import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Eye, LoaderCircle, PenLine, Sparkles, Upload, X } from 'lucide-react';
import { Toolbar } from './components/Toolbar';
import { Editor } from './components/Editor';
import { Preview } from './components/Preview';
import { AIPanel } from './components/AIPanel';
import { SettingsPanel } from './components/SettingsPanel';
import type { DocPrefs, DraftState, ExportPayload, RecentFile, ToastKind, ToastMessage } from './types';
import { TEMPLATES, SAMPLE_TEMPLATE, getTemplate } from './services/templates';
import { extractFrontMatter, parseMarkdown } from './services/markdownService';
import { autoFormatMarkdown, getDocumentStats, slugifyFileName } from './services/markdownTools';
import {
  DEFAULT_PREFS,
  loadAiKey,
  loadDraft,
  loadPrefs,
  loadSplit,
  loadZoom,
  saveAiKey,
  saveDraft,
  savePrefs,
  saveSplit,
  saveZoom,
  sanitizeCustomCss,
  type ZoomSetting
} from './services/storage';
import { buildExportPayload, buildStandaloneHtml } from './services/export';
import {
  basename,
  downloadBlob,
  exportPdfInBrowser,
  getDesktopApi,
  isWindowsDesktop,
  openExternalUrl,
  refreshRecentList,
  sanitizeDownloadName
} from './services/desktop';

const ACCEPTED_EXTENSIONS = ['md', 'markdown', 'mdown', 'mkd', 'txt'];
const ERROR_TOAST_MS = 6500;
const TOAST_MS = 4200;

function isSupportedMarkdownFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((extension) => lower.endsWith(`.${extension}`));
}

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsText(file);
  });
}

function App() {
  const desktopApi = getDesktopApi();
  const desktopMode = Boolean(desktopApi);
  const windowsChrome = isWindowsDesktop();

  // --- Document state -------------------------------------------------------
  const [booted, setBooted] = useState(false);
  const [markdown, setMarkdown] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [filePath, setFilePath] = useState<string | null>(null);
  const [docName, setDocName] = useState('Untitled.md');
  const [lastAiMarkdown, setLastAiMarkdown] = useState<string | null>(null);

  // --- Preferences & UI state ----------------------------------------------
  const [prefs, setPrefs] = useState<DocPrefs>(() => loadPrefs());
  const [zoom, setZoom] = useState<ZoomSetting>(() => loadZoom());
  const [aiKey, setAiKey] = useState<string>(() => loadAiKey());
  const [split, setSplit] = useState<number>(() => loadSplit());
  const [dragging, setDragging] = useState(false);
  const [panel, setPanel] = useState<'ai' | 'settings' | null>(null);
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [recent, setRecent] = useState<RecentFile[]>([]);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [saveIndicator, setSaveIndicator] = useState<'idle' | 'saved'>('saved');
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingHtml, setExportingHtml] = useState(false);
  const [appVersion, setAppVersion] = useState('1.1.0');
  const [dropActive, setDropActive] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isDraggingDivider, setIsDraggingDivider] = useState(false);

  const panesRef = useRef<HTMLDivElement>(null);
  const webFileInputRef = useRef<HTMLInputElement>(null);
  const toastIdRef = useRef(0);
  const dragDepthRef = useRef(0);
  const actionsRef = useRef<Record<string, (...args: never[]) => unknown>>({});
  const draftRef = useRef<DraftState | null>(null);
  const bootedRef = useRef(false);

  // --- Toasts ---------------------------------------------------------------
  const dismissToast = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (kind: ToastKind, message: string) => {
      const id = ++toastIdRef.current;
      setToasts((previous) => [...previous.slice(-3), { id, kind, message }]);
      window.setTimeout(() => dismissToast(id), kind === 'error' ? ERROR_TOAST_MS : TOAST_MS);
    },
    [dismissToast]
  );

  // --- Derived document data ------------------------------------------------
  const parsed = useMemo(() => {
    const front = extractFrontMatter(markdown);
    return { html: parseMarkdown(front.content), title: front.title || '', author: front.author || '' };
  }, [markdown]);

  const stats = useMemo(() => getDocumentStats(markdown), [markdown]);
  const dirty = markdown !== savedContent;

  const suggestedBase = useMemo(() => {
    if (parsed.title) return slugifyFileName(parsed.title, 'document');
    const base = docName.replace(/\.[^.]+$/, '');
    if (base && base.toLowerCase() !== 'untitled') return slugifyFileName(base, 'document');
    return 'document';
  }, [parsed.title, docName]);

  const suggestedMd = filePath && /\.(md|markdown)$/i.test(docName) ? docName : `${suggestedBase}.md`;

  const getPdfPayload = useCallback(
    (): ExportPayload =>
      buildExportPayload({
        html: parsed.html,
        prefs,
        title: parsed.title || suggestedBase,
        suggestedName: `${suggestedBase}.pdf`
      }),
    [parsed.html, parsed.title, prefs, suggestedBase]
  );

  // --- Desktop bridge discovery --------------------------------------------
  useEffect(() => {
    const api = getDesktopApi();
    if (!api) return;
    let cancelled = false;
    api
      .getAppInfo()
      .then((info) => {
        if (!cancelled && info?.version) setAppVersion(info.version);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const loadRecent = useCallback(async () => {
    const list = await refreshRecentList();
    setRecent(list);
  }, []);

  useEffect(() => {
    if (desktopMode) void loadRecent();
  }, [desktopMode, loadRecent]);

  // --- Boot: launch file, then draft, then sample --------------------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const api = getDesktopApi();
        if (api) {
          const launchFile = await api.getLaunchFile();
          if (launchFile) {
            const result = await api.readFile(launchFile);
            if (cancelled) return;
            if (result.ok && typeof result.content === 'string') {
              setMarkdown(result.content);
              setSavedContent(result.content);
              setFilePath(result.filePath || launchFile);
              setDocName(result.name || basename(launchFile));
              setBooted(true);
              void loadRecent();
              return;
            }
            notify('error', `Could not open ${basename(launchFile)}: ${result.error || 'Unknown error'}`);
          }
        }
        const draft = loadDraft();
        if (cancelled) return;
        if (draft) {
          setMarkdown(draft.markdown);
          setSavedContent(draft.savedContent);
          setFilePath(draft.filePath);
          setDocName(draft.fileName || (draft.filePath ? basename(draft.filePath) : 'Untitled.md'));
        } else {
          setMarkdown(SAMPLE_TEMPLATE.content);
          setSavedContent(SAMPLE_TEMPLATE.content);
          setFilePath(null);
          setDocName('sample-field-guide.md');
        }
        setBooted(true);
      } catch {
        if (cancelled) return;
        setMarkdown(SAMPLE_TEMPLATE.content);
        setSavedContent(SAMPLE_TEMPLATE.content);
        setDocName('sample-field-guide.md');
        setBooted(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [notify]);

  // --- Persistence ----------------------------------------------------------
  useEffect(() => {
    savePrefs(prefs);
  }, [prefs]);

  // Keep the newest draft in a ref so it can be flushed synchronously when the
  // window closes before the debounce timer fires.
  useEffect(() => {
    draftRef.current = {
      markdown,
      savedContent,
      filePath,
      fileName: docName,
      savedAt: Date.now()
    };
    bootedRef.current = booted;
  });

  useEffect(() => {
    const flushDraft = () => {
      if (!bootedRef.current || !draftRef.current) return;
      saveDraft({ ...draftRef.current, savedAt: Date.now() });
    };
    window.addEventListener('pagehide', flushDraft);
    window.addEventListener('beforeunload', flushDraft);
    return () => {
      window.removeEventListener('pagehide', flushDraft);
      window.removeEventListener('beforeunload', flushDraft);
      flushDraft();
    };
  }, []);

  useEffect(() => {
    if (!booted) return;
    setSaveIndicator('idle');
    const timer = window.setTimeout(() => {
      if (draftRef.current) saveDraft(draftRef.current);
      setSaveIndicator('saved');
    }, 450);
    return () => window.clearTimeout(timer);
  }, [booted, markdown, savedContent, filePath, docName]);

  useEffect(() => {
    if (!booted) return;
    const timer = window.setTimeout(() => saveSplit(split), 200);
    return () => window.clearTimeout(timer);
  }, [split, booted]);

  useEffect(() => {
    if (!booted) return;
    document.title = `${dirty ? '● ' : ''}${docName} — MarkFlow`;
  }, [booted, dirty, docName]);

  // Expose the current export payload for the desktop smoke test and debugging.
  useEffect(() => {
    window.__markflow = { getExportPayload: getPdfPayload };
    return () => {
      delete window.__markflow;
    };
  }, [getPdfPayload]);

  // --- Preferences / zoom ---------------------------------------------------
  const handlePrefsChange = useCallback((patch: Partial<DocPrefs>) => {
    setPrefs((previous) => {
      const next = { ...previous, ...patch };
      if (patch.customCss !== undefined) next.customCss = sanitizeCustomCss(patch.customCss);
      return next;
    });
  }, []);

  const handleZoomChange = useCallback((next: ZoomSetting) => {
    setZoom(next);
    saveZoom(next);
  }, []);

  const handleResetPrefs = useCallback(() => {
    setPrefs({ ...DEFAULT_PREFS });
  }, []);

  const handleSaveApiKey = useCallback(
    (key: string) => {
      setAiKey(key);
      saveAiKey(key);
      if (!key.trim()) setPanel((current) => (current === 'ai' ? null : current));
    },
    []
  );

  const handleOpenExternal = useCallback((url: string) => {
    void openExternalUrl(url);
  }, []);

  // --- Document actions -----------------------------------------------------
  const confirmDiscard = useCallback(
    (reason: string): boolean => {
      if (!dirty || !markdown.trim()) return true;
      return window.confirm(`“${docName}” has unsaved changes. ${reason}`);
    },
    [dirty, markdown, docName]
  );

  const handleMarkdownChange = useCallback((next: string) => {
    setMarkdown(next);
    setLastAiMarkdown(null);
  }, []);

  const handleNew = useCallback(
    (templateId: string) => {
      const template = getTemplate(templateId) ?? getTemplate('blank')!;
      if (!confirmDiscard('Starting a new document will replace it.')) return;
      setMarkdown(template.content);
      setSavedContent('');
      setFilePath(null);
      setDocName(template.id === 'blank' ? 'Untitled.md' : `${slugifyFileName(template.name, 'document')}.md`);
      setLastAiMarkdown(null);
      setPanel(null);
      setMobileView('editor');
      setPrefs((previous) => ({
        ...previous,
        theme: template.theme ?? previous.theme,
        customCss: ''
      }));
      notify('info', template.id === 'blank' ? 'New blank document.' : `Loaded the “${template.name}” template.`);
    },
    [confirmDiscard, notify]
  );

  const applyOpenedContent = useCallback((content: string, name: string, path: string | null, clean: boolean) => {
    setMarkdown(content);
    setSavedContent(clean ? content : '');
    setFilePath(path);
    setDocName(name);
    setLastAiMarkdown(null);
    setPrefs((previous) => ({ ...previous, customCss: '' }));
  }, []);

  const openPath = useCallback(
    async (path: string) => {
      const api = getDesktopApi();
      if (!api || !path) return;
      if (!isSupportedMarkdownFile(path)) {
        notify('warning', 'MarkFlow opens Markdown (.md, .markdown) and .txt files.');
        return;
      }
      if (!confirmDiscard('Opening another file will replace it.')) return;
      try {
        const result = await api.readFile(path);
        if (!result.ok || typeof result.content !== 'string') {
          notify('error', result.error || `Could not open ${basename(path)}.`);
          await loadRecent();
          return;
        }
        applyOpenedContent(result.content, result.name || basename(path), result.filePath || path, true);
        setPanel(null);
        setMobileView('editor');
        notify('success', `Opened ${result.name || basename(path)}`);
        await loadRecent();
      } catch {
        notify('error', `Could not open ${basename(path)}.`);
      }
    },
    [applyOpenedContent, confirmDiscard, loadRecent, notify]
  );

  const handleOpen = useCallback(async () => {
    const api = getDesktopApi();
    if (!api) {
      webFileInputRef.current?.click();
      return;
    }
    try {
      const result = await api.openFileDialog();
      if (result.canceled) return;
      if (result.error || typeof result.content !== 'string') {
        notify('error', result.error || 'Could not open that file.');
        return;
      }
      if (!confirmDiscard('Opening another file will replace it.')) return;
      applyOpenedContent(result.content, result.name || basename(result.filePath || 'Untitled.md'), result.filePath || null, true);
      setPanel(null);
      setMobileView('editor');
      notify('success', `Opened ${result.name || basename(result.filePath || 'file')}`);
      await loadRecent();
    } catch {
      notify('error', 'Could not open that file.');
    }
  }, [applyOpenedContent, confirmDiscard, loadRecent, notify]);

  const handleWebFileInput = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      if (!isSupportedMarkdownFile(file.name)) {
        notify('warning', 'Choose a Markdown (.md, .markdown) or .txt file.');
        return;
      }
      try {
        const content = await readFileAsText(file);
        if (!confirmDiscard('Opening another file will replace it.')) return;
        applyOpenedContent(content, file.name, null, true);
        setPanel(null);
        setMobileView('editor');
        notify('success', `Opened ${file.name}`);
      } catch {
        notify('error', 'Could not read that file.');
      }
    },
    [applyOpenedContent, confirmDiscard, notify]
  );

  const handleSave = useCallback(async (): Promise<boolean> => {
    const api = getDesktopApi();
    if (api && filePath) {
      setSaving(true);
      try {
        const result = await api.saveFile(filePath, markdown);
        if (result.ok) {
          setSavedContent(markdown);
          if (result.name) setDocName(result.name);
          notify('success', `Saved ${result.name || basename(filePath)}`);
          await loadRecent();
          return true;
        }
        notify('error', result.error || 'Could not save the file.');
        return false;
      } catch {
        notify('error', 'Could not save the file.');
        return false;
      } finally {
        setSaving(false);
      }
    }
    if (api) {
      // No path yet: Save behaves like Save As.
      setSaving(true);
      try {
        const result = await api.saveFileAs(markdown, suggestedMd);
        if (result.canceled) return false;
        if (result.ok) {
          setFilePath(result.filePath || null);
          setDocName(result.name || suggestedMd);
          setSavedContent(markdown);
          notify('success', `Saved ${result.name || suggestedMd}`);
          await loadRecent();
          return true;
        }
        notify('error', result.error || 'Could not save the file.');
        return false;
      } catch {
        notify('error', 'Could not save the file.');
        return false;
      } finally {
        setSaving(false);
      }
    }

    // Web build: save downloads a Markdown copy.
    const name = sanitizeDownloadName(suggestedMd, 'document.md');
    downloadBlob(name, markdown, 'text/markdown;charset=utf-8');
    setSavedContent(markdown);
    setDocName(name);
    notify('success', `Downloaded ${name}`);
    return true;
  }, [filePath, loadRecent, markdown, notify, suggestedMd]);

  const handleSaveAs = useCallback(async (): Promise<boolean> => {
    const api = getDesktopApi();
    if (!api) return handleSave();
    setSaving(true);
    try {
      const result = await api.saveFileAs(markdown, suggestedMd);
      if (result.canceled) return false;
      if (result.ok) {
        setFilePath(result.filePath || null);
        setDocName(result.name || suggestedMd);
        setSavedContent(markdown);
        notify('success', `Saved ${result.name || suggestedMd}`);
        await loadRecent();
        return true;
      }
      notify('error', result.error || 'Could not save the file.');
      return false;
    } catch {
      notify('error', 'Could not save the file.');
      return false;
    } finally {
      setSaving(false);
    }
  }, [handleSave, loadRecent, markdown, notify, suggestedMd]);

  const handleExportPdf = useCallback(async () => {
    if (exportingPdf) return;
    if (!parsed.html.trim()) {
      notify('warning', 'Nothing to export yet. Write or open a document first.');
      return;
    }
    const payload = getPdfPayload();
    const api = getDesktopApi();
    if (!api) {
      const result = exportPdfInBrowser(payload);
      if (result.ok) notify('info', 'Print window opened. Choose “Save as PDF” in the dialog.');
      else notify('error', result.error || 'Could not open the print window.');
      return;
    }
    setExportingPdf(true);
    try {
      const result = await api.exportPdf(payload);
      if (result.canceled) return;
      if (result.error || !result.filePath) {
        notify('error', result.error || 'PDF export failed.');
        return;
      }
      notify('success', `Exported ${result.name || basename(result.filePath)}`);
    } catch {
      notify('error', 'PDF export failed. Please try again.');
    } finally {
      setExportingPdf(false);
    }
  }, [exportingPdf, getPdfPayload, notify, parsed.html]);

  const handleExportHtml = useCallback(async () => {
    if (exportingHtml) return;
    if (!parsed.html.trim()) {
      notify('warning', 'Nothing to export yet. Write or open a document first.');
      return;
    }
    const payload = buildExportPayload({
      html: parsed.html,
      prefs,
      title: parsed.title || suggestedBase,
      suggestedName: `${suggestedBase}.html`
    });
    const html = buildStandaloneHtml(payload);
    const api = getDesktopApi();
    if (!api) {
      const name = sanitizeDownloadName(`${suggestedBase}.html`, 'document.html');
      downloadBlob(name, html, 'text/html;charset=utf-8');
      notify('success', `Downloaded ${name}`);
      return;
    }
    setExportingHtml(true);
    try {
      const result = await api.saveHtmlFile(html, `${suggestedBase}.html`);
      if (result.canceled) return;
      if (result.error || !result.filePath) {
        notify('error', result.error || 'Could not export HTML.');
        return;
      }
      notify('success', `Exported ${result.name || basename(result.filePath)}`);
    } catch {
      notify('error', 'Could not export HTML.');
    } finally {
      setExportingHtml(false);
    }
  }, [exportingHtml, notify, parsed.html, parsed.title, prefs, suggestedBase]);

  const handleTidy = useCallback(() => {
    const next = autoFormatMarkdown(markdown);
    if (next === markdown) {
      notify('info', 'Markdown is already tidy.');
      return;
    }
    setMarkdown(next);
    setLastAiMarkdown(null);
    notify('success', 'Markdown tidied — headings, list markers and spacing normalized.');
  }, [markdown, notify]);

  // --- AI actions -----------------------------------------------------------
  const handleApplyAiMarkdown = useCallback(
    (next: string) => {
      setLastAiMarkdown(markdown);
      setMarkdown(next);
    },
    [markdown]
  );

  const handleUndoAiMarkdown = useCallback(() => {
    if (lastAiMarkdown === null) return;
    setMarkdown(lastAiMarkdown);
    setLastAiMarkdown(null);
    notify('info', 'AI edit undone.');
  }, [lastAiMarkdown, notify]);

  const handleApplyAiCss = useCallback((css: string) => {
    setPrefs((previous) => ({ ...previous, customCss: sanitizeCustomCss(css) }));
  }, []);

  const handleClearAiCss = useCallback(() => {
    setPrefs((previous) => ({ ...previous, customCss: '' }));
    notify('info', 'Custom style removed.');
  }, [notify]);

  // --- Drag and drop --------------------------------------------------------
  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer?.types?.includes('Files')) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setDropActive(true);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer?.types?.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer?.types?.includes('Files')) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDropActive(false);
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepthRef.current = 0;
    setDropActive(false);
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    if (!isSupportedMarkdownFile(file.name)) {
      notify('warning', 'Drop a Markdown (.md, .markdown) or .txt file to open it.');
      return;
    }
    const api = getDesktopApi();
    const path = api ? api.getPathForFile(file) : '';
    if (api && path) {
      await openPath(path);
      return;
    }
    try {
      const content = await readFileAsText(file);
      if (!confirmDiscard('Opening another file will replace it.')) return;
      applyOpenedContent(content, file.name, null, true);
      setPanel(null);
      notify('success', `Opened ${file.name}`);
    } catch {
      notify('error', 'Could not read that file.');
    }
  };

  // --- Divider resizing -----------------------------------------------------
  const handleDividerPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture is best-effort */
    }
    setIsDraggingDivider(true);
  };

  useEffect(() => {
    if (!isDraggingDivider) return;
    const handleMove = (event: PointerEvent) => {
      const rect = panesRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const position = ((event.clientX - rect.left) / rect.width) * 100;
      setSplit(Math.min(75, Math.max(25, position)));
    };
    const handleUp = () => setIsDraggingDivider(false);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    const previousCursor = document.body.style.cursor;
    const previousSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousSelect;
    };
  }, [isDraggingDivider]);

  const handleDividerKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setSplit((value) => Math.max(25, value - 2));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setSplit((value) => Math.min(75, value + 2));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setSplit(50);
    }
  };

  // --- Latest actions for menu / keyboard listeners ------------------------
  useEffect(() => {
    actionsRef.current = {
      new: () => handleNew('blank'),
      open: handleOpen,
      save: handleSave,
      'save-as': handleSaveAs,
      'export-pdf': handleExportPdf,
      'export-html': handleExportHtml,
      settings: () => setPanel('settings'),
      about: () => setPanel('settings'),
      openPath
    };
  });

  useEffect(() => {
    const api = getDesktopApi();
    if (!api) return;
    const offMenu = api.onMenuAction((action) => {
      const handler = actionsRef.current[action];
      if (handler) void handler();
    });
    const offOpen = api.onOpenFile((path) => {
      void actionsRef.current.openPath?.(path as never);
    });
    return () => {
      offMenu();
      offOpen();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (panel) {
          event.preventDefault();
          setPanel(null);
        }
        return;
      }
      const mod = event.ctrlKey || event.metaKey;
      if (!mod || event.altKey) return;
      const key = event.key.toLowerCase();

      // Ctrl+P exports a PDF on both desktop and web (browser print is not useful here).
      if (key === 'p' && !event.shiftKey) {
        event.preventDefault();
        void actionsRef.current['export-pdf']();
        return;
      }
      if (desktopMode) return; // native menu accelerators handle the rest on desktop
      if (key === 's') {
        event.preventDefault();
        void (event.shiftKey ? actionsRef.current['save-as']() : actionsRef.current.save());
      } else if (key === 'o') {
        event.preventDefault();
        void actionsRef.current.open();
      } else if (key === 'n') {
        event.preventDefault();
        void actionsRef.current.new();
      } else if (key === 'e' && event.shiftKey) {
        event.preventDefault();
        void actionsRef.current['export-pdf']();
      } else if (key === ',') {
        event.preventDefault();
        setPanel((current) => (current === 'settings' ? null : 'settings'));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [desktopMode, panel]);

  // --- Render ---------------------------------------------------------------
  const appClass = [
    'app',
    desktopMode ? 'is-desktop' : 'is-web',
    windowsChrome ? 'is-desktop-win' : '',
    isDraggingDivider ? 'is-resizing' : '',
    dropActive ? 'is-drop-active' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={appClass}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <Toolbar
        docName={docName}
        dirty={dirty}
        isDesktop={desktopMode}
        recent={recent}
        templates={TEMPLATES}
        activePanel={panel}
        exporting={exportingPdf}
        saving={saving}
        onNew={handleNew}
        onOpen={handleOpen}
        onOpenPath={(path) => void openPath(path)}
        onSave={() => void handleSave()}
        onSaveAs={() => void handleSaveAs()}
        onExportPdf={() => void handleExportPdf()}
        onExportHtml={() => void handleExportHtml()}
        onToggleAi={() => setPanel((current) => (current === 'ai' ? null : 'ai'))}
        onToggleSettings={() => setPanel((current) => (current === 'settings' ? null : 'settings'))}
      />

      <div className="app-body">
        {!booted ? (
          <div className="boot-screen" role="status" aria-live="polite">
            <div className="boot-mark" aria-hidden="true">
              <PenLine size={22} />
            </div>
            <div className="boot-text">Opening your studio…</div>
          </div>
        ) : (
          <>
            <div className="mobile-tabs" role="tablist" aria-label="Workspace view">
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === 'editor'}
                className={`mobile-tab${mobileView === 'editor' ? ' is-active' : ''}`}
                onClick={() => setMobileView('editor')}
              >
                <PenLine size={15} aria-hidden="true" />
                Editor
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === 'preview'}
                className={`mobile-tab${mobileView === 'preview' ? ' is-active' : ''}`}
                onClick={() => setMobileView('preview')}
              >
                <Eye size={15} aria-hidden="true" />
                Preview
              </button>
            </div>

            <div className="workspace">
              <main
                className="panes"
                ref={panesRef}
                style={{ '--split': split } as React.CSSProperties}
              >
                <div className={`pane pane-editor${mobileView === 'editor' ? ' is-mobile-active' : ''}`}>
                  <Editor
                    value={markdown}
                    onChange={handleMarkdownChange}
                    onTidy={handleTidy}
                    onCursorChange={setCursor}
                  />
                </div>

                <div
                  className="pane-divider"
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="Resize editor and preview"
                  aria-valuemin={25}
                  aria-valuemax={75}
                  aria-valuenow={Math.round(split)}
                  tabIndex={0}
                  title="Drag to resize · double-click to reset"
                  onPointerDown={handleDividerPointerDown}
                  onKeyDown={handleDividerKeyDown}
                  onDoubleClick={() => setSplit(50)}
                >
                  <span className="pane-divider-grip" aria-hidden="true" />
                </div>

                <div className={`pane pane-preview${mobileView === 'preview' ? ' is-mobile-active' : ''}`}>
                  <Preview
                    html={parsed.html}
                    prefs={prefs}
                    zoom={zoom}
                    onZoomChange={handleZoomChange}
                    onPrefsChange={handlePrefsChange}
                    onOpenExternal={handleOpenExternal}
                    onInsertSample={() => handleNew('sample')}
                    onOpenFile={() => void handleOpen()}
                  />
                </div>

                {isDraggingDivider && <div className="resize-shield" aria-hidden="true" />}
              </main>

              {panel === 'ai' && (
                <AIPanel
                  markdown={markdown}
                  prefs={prefs}
                  apiKey={aiKey}
                  onSaveApiKey={handleSaveApiKey}
                  onApplyMarkdown={handleApplyAiMarkdown}
                  onUndoAiMarkdown={handleUndoAiMarkdown}
                  canUndoAi={lastAiMarkdown !== null}
                  onApplyCss={handleApplyAiCss}
                  onClearCss={handleClearAiCss}
                  onOpenSettings={() => setPanel('settings')}
                  onOpenExternal={handleOpenExternal}
                  onClose={() => setPanel(null)}
                  notify={notify}
                />
              )}

              {panel === 'settings' && (
                <SettingsPanel
                  prefs={prefs}
                  appVersion={appVersion}
                  apiKey={aiKey}
                  isDesktop={desktopMode}
                  onPrefsChange={handlePrefsChange}
                  onResetPrefs={handleResetPrefs}
                  onSaveApiKey={handleSaveApiKey}
                  onOpenExternal={handleOpenExternal}
                  onClose={() => setPanel(null)}
                  notify={notify}
                />
              )}
            </div>

            <footer className="status-bar">
              <div className="status-left">
                <span className="status-item status-mode">{desktopMode ? 'Desktop' : 'Web'}</span>
                <span className="status-item status-hide-sm">Markdown · UTF-8</span>
                {exportingHtml && <span className="status-item">Exporting HTML…</span>}
              </div>
              <div className="status-right">
                <span className="status-item">{stats.words.toLocaleString()} words</span>
                <span className="status-item status-hide-sm">{stats.characters.toLocaleString()} chars</span>
                <span className="status-item status-hide-md">{stats.lines.toLocaleString()} lines</span>
                <span className="status-item status-hide-md">
                  {stats.readingMinutes > 0 ? `${stats.readingMinutes} min read` : '—'}
                </span>
                <span className="status-item status-hide-md">
                  Ln {cursor.line}, Col {cursor.column}
                </span>
                <span className="status-item status-autosave" title="Drafts are saved automatically on this device">
                  {saveIndicator === 'saved' ? (
                    <CircleCheck size={13} aria-hidden="true" />
                  ) : (
                    <LoaderCircle size={13} className="spin" aria-hidden="true" />
                  )}
                  {saveIndicator === 'saved' ? 'Autosaved' : 'Saving…'}
                </span>
              </div>
            </footer>
          </>
        )}
      </div>

      {dropActive && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-card">
            <Upload size={28} />
            <div className="drop-title">Drop to open</div>
            <div className="drop-sub">Markdown (.md, .markdown) and .txt files</div>
          </div>
        </div>
      )}

      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
            <span className="toast-icon" aria-hidden="true">
              {toast.kind === 'success' ? (
                <CircleCheck size={16} />
              ) : toast.kind === 'error' || toast.kind === 'warning' ? (
                <CircleAlert size={16} />
              ) : (
                <Sparkles size={16} />
              )}
            </span>
            <span className="toast-text">{toast.message}</span>
            <button type="button" className="toast-close" onClick={() => dismissToast(toast.id)} aria-label="Dismiss notification">
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <input
        ref={webFileInputRef}
        type="file"
        accept=".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => void handleWebFileInput(event)}
      />
    </div>
  );
}

export default App;
