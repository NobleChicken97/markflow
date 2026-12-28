// MarkFlow desktop shell: native file I/O, menu, recent files and PDF export.
const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  shell,
  screen
} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');

const APP_NAME = 'MarkFlow';
const MIN_WIDTH = 940;
const MIN_HEIGHT = 600;
const SMOKE = process.argv.includes('--smoke-test');
const DEV_URL = process.env.VITE_DEV_SERVER_URL || '';
const RENDERER_INDEX = path.join(__dirname, '..', 'dist', 'index.html');
const MAX_RECENT = 8;

const MARKDOWN_FILTERS = [
  { name: 'Markdown', extensions: ['md', 'markdown', 'mdown', 'mkd', 'txt'] },
  { name: 'All Files', extensions: ['*'] }
];
const HTML_FILTERS = [
  { name: 'HTML Document', extensions: ['html', 'htm'] },
  { name: 'All Files', extensions: ['*'] }
];
const PDF_FILTERS = [{ name: 'PDF Document', extensions: ['pdf'] }];

let mainWindow = null;
let pendingOpenFile = null;
let settings = { recent: [], lastDirectory: '', windowBounds: null, maximized: false };
const printJobs = new Map();

// ---------------------------------------------------------------------------
// Settings (JSON file in userData)
// ---------------------------------------------------------------------------

function settingsFile() {
  return path.join(app.getPath('userData'), 'markflow-settings.json');
}

function loadSettings() {
  try {
    const raw = fs.readFileSync(settingsFile(), 'utf8');
    const parsed = JSON.parse(raw);
    settings = {
      recent: Array.isArray(parsed.recent) ? parsed.recent.filter((p) => typeof p === 'string') : [],
      lastDirectory: typeof parsed.lastDirectory === 'string' ? parsed.lastDirectory : '',
      windowBounds: parsed.windowBounds && typeof parsed.windowBounds === 'object' ? parsed.windowBounds : null,
      maximized: Boolean(parsed.maximized)
    };
  } catch {
    settings = { recent: [], lastDirectory: '', windowBounds: null, maximized: false };
  }
}

function persistSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2), 'utf8');
  } catch (error) {
    console.warn('[settings] Could not persist settings:', error.message);
  }
}

function rememberDirectory(filePath) {
  if (filePath) settings.lastDirectory = path.dirname(filePath);
  persistSettings();
}

function addRecent(filePath) {
  if (!filePath) return;
  const resolved = path.resolve(filePath);
  settings.recent = [resolved, ...settings.recent.filter((p) => p !== resolved)].slice(0, MAX_RECENT);
  persistSettings();
  refreshMenu();
}

function getRecent() {
  return settings.recent.filter((p) => {
    try {
      return fs.statSync(p).isFile();
    } catch {
      return false;
    }
  });
}

function initialDirectory() {
  try {
    if (settings.lastDirectory && fs.statSync(settings.lastDirectory).isDirectory()) {
      return settings.lastDirectory;
    }
  } catch {
    /* ignore missing directory */
  }
  return app.getPath('documents');
}

// ---------------------------------------------------------------------------
// File helpers
// ---------------------------------------------------------------------------

function isReadableFile(filePath) {
  try {
    return typeof filePath === 'string' && fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function findFileArg(argv) {
  for (const arg of argv.slice(1)) {
    if (!arg || arg.startsWith('-')) continue;
    if (arg === '.' || arg === '..') continue;
    if (isReadableFile(arg)) return path.resolve(arg);
  }
  return null;
}

async function readTextFile(filePath) {
  const resolved = path.resolve(filePath);
  const content = await fsp.readFile(resolved, 'utf8');
  return { filePath: resolved, name: path.basename(resolved), content };
}

async function writeTextFile(filePath, content) {
  const resolved = path.resolve(filePath);
  await fsp.writeFile(resolved, String(content), 'utf8');
  return resolved;
}

function sanitizeFileName(name, fallback) {
  const cleaned = String(name || '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/[. ]+$/g, '')
    .trim();
  return cleaned || fallback;
}

function ensureExtension(filePath, extension) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === extension) return filePath;
  if (!ext) return `${filePath}${extension}`;
  return filePath;
}

// ---------------------------------------------------------------------------
// PDF pipeline
// ---------------------------------------------------------------------------

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ALLOWED_PAGE_SIZES = new Set(['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'Legal', 'Letter', 'Tabloid', 'Ledger']);

function normalizePrintOptions(options = {}) {
  const raw = options && typeof options === 'object' ? options : {};
  const margin = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(35, Math.max(6, n)) : 16;
  };
  const topMm = margin(raw.marginTopMm);
  const rightMm = margin(raw.marginRightMm);
  const bottomMm = margin(raw.marginBottomMm);
  const leftMm = margin(raw.marginLeftMm);
  const pageNumbers = Boolean(raw.pageNumbers);
  const title = escapeHtml(String(raw.title || 'Document').slice(0, 160));
  const toInches = (mm) => mm / 25.4;

  // Chromium renders header/footer templates inside the page margins. Reserve
  // enough room at the bottom so page numbers never collide with body text.
  const footerReserveMm = 13;
  const effectiveBottomMm = pageNumbers ? Math.max(bottomMm, footerReserveMm) : bottomMm;

  const footerTemplate = pageNumbers
    ? `<div style="width:100%;font-size:8px;line-height:1;color:#7a7168;font-family:'Segoe UI',Arial,sans-serif;padding:0 2mm;display:flex;justify-content:space-between;align-items:center;">
         <span style="max-width:72%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;">${title}</span>
         <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
       </div>`
    : '<span></span>';

  return {
    landscape: Boolean(raw.landscape),
    displayHeaderFooter: pageNumbers,
    printBackground: true,
    scale: 1,
    pageSize: ALLOWED_PAGE_SIZES.has(raw.pageSize) ? raw.pageSize : 'A4',
    margins: {
      top: toInches(topMm),
      right: toInches(rightMm),
      bottom: toInches(effectiveBottomMm),
      left: toInches(leftMm)
    },
    headerTemplate: '<span></span>',
    footerTemplate,
    preferCSSPageSize: false
  };
}

function waitForPrintJob(printWin, payload) {
  return new Promise((resolve, reject) => {
    const id = printWin.webContents.id;
    const timer = setTimeout(() => {
      printJobs.delete(id);
      reject(new Error('Print preview timed out'));
    }, 25000);
    printJobs.set(id, {
      payload,
      resolve: () => {
        clearTimeout(timer);
        printJobs.delete(id);
        resolve();
      },
      reject: (error) => {
        clearTimeout(timer);
        printJobs.delete(id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
    printWin.once('closed', () => {
      const job = printJobs.get(id);
      if (job) {
        clearTimeout(timer);
        printJobs.delete(id);
        job.reject(new Error('Print preview window closed unexpectedly'));
      }
    });
  });
}

async function exportPdfToFile(payload, outPath) {
  if (!payload || typeof payload.html !== 'string' || typeof payload.css !== 'string') {
    throw new Error('Invalid PDF export payload');
  }
  const printWin = new BrowserWindow({
    show: false,
    width: 900,
    height: 1200,
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false
    }
  });
  printWin.webContents.setAudioMuted(true);
  printWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  try {
    const rendered = waitForPrintJob(printWin, {
      html: payload.html,
      css: payload.css,
      title: String(payload.title || 'Document')
    });
    // If loadFile() rejects, the finally block destroys the window and rejects
    // this promise; mark it handled so that path never becomes an unhandled rejection.
    rendered.catch(() => {});
    await printWin.loadFile(RENDERER_INDEX, { query: { print: '1' } });
    await rendered;
    // Give Chromium one paint tick after fonts and images are ready.
    await new Promise((resolve) => setTimeout(resolve, 60));
    const options = normalizePrintOptions(payload.options);
    const pdf = await printWin.webContents.printToPDF(options);
    await fsp.writeFile(outPath, pdf);
    return { bytes: pdf.length };
  } finally {
    if (!printWin.isDestroyed()) printWin.destroy();
  }
}

let exportQueue = Promise.resolve();
function queueExport(task) {
  const run = exportQueue.then(task, task);
  exportQueue = run.catch(() => {});
  return run;
}

// ---------------------------------------------------------------------------
// Native menu
// ---------------------------------------------------------------------------

function sendMenuAction(action) {
  const win = BrowserWindow.getFocusedWindow() || mainWindow;
  if (win && !win.isDestroyed()) win.webContents.send('menu:action', action);
}

function openFilePathInApp(filePath) {
  if (!filePath) return;
  if (!mainWindow || mainWindow.isDestroyed()) {
    pendingOpenFile = filePath;
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (mainWindow.webContents.isLoading()) {
    pendingOpenFile = filePath;
    return;
  }
  mainWindow.webContents.send('app:open-file', filePath);
}

function refreshMenu() {
  const recent = getRecent();
  const recentItems = recent.length
    ? recent.map((filePath) => ({
        label: path.basename(filePath),
        click: () => openFilePathInApp(filePath)
      }))
    : [{ label: 'No recent files', enabled: false }];

  const template = [
    {
      label: '&File',
      submenu: [
        { label: 'New Document', accelerator: 'CmdOrCtrl+N', click: () => sendMenuAction('new') },
        { label: 'Open…', accelerator: 'CmdOrCtrl+O', click: () => sendMenuAction('open') },
        { label: 'Open Recent', submenu: recentItems },
        { type: 'separator' },
        { label: 'Save', accelerator: 'CmdOrCtrl+S', click: () => sendMenuAction('save') },
        { label: 'Save As…', accelerator: 'CmdOrCtrl+Shift+S', click: () => sendMenuAction('save-as') },
        { type: 'separator' },
        { label: 'Export to PDF…', accelerator: 'CmdOrCtrl+Shift+E', click: () => sendMenuAction('export-pdf') },
        { label: 'Export to HTML…', click: () => sendMenuAction('export-html') },
        { type: 'separator' },
        { label: 'Settings', accelerator: 'CmdOrCtrl+,', click: () => sendMenuAction('settings') },
        { type: 'separator' },
        { role: 'quit', label: 'Exit' }
      ]
    },
    {
      label: '&Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'delete' },
        { type: 'separator' },
        { role: 'selectAll' }
      ]
    },
    {
      label: '&View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: '&Help',
      submenu: [
        {
          label: 'Markdown Syntax Guide',
          click: () => shell.openExternal('https://www.markdownguide.org/cheat-sheet/')
        },
        {
          label: 'GitHub Repository',
          click: () => shell.openExternal('https://github.com/NobleChicken97/markflow')
        },
        { type: 'separator' },
        { label: 'About MarkFlow', click: () => sendMenuAction('about') }
      ]
    }
  ];

  if (process.platform === 'darwin') {
    template.unshift({
      label: APP_NAME,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    });
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------------------------------------------------------------------------
// Main window
// ---------------------------------------------------------------------------

function getSavedBounds() {
  const saved = settings.windowBounds;
  if (
    saved &&
    Number.isFinite(saved.width) &&
    Number.isFinite(saved.height) &&
    saved.width >= MIN_WIDTH &&
    saved.height >= MIN_HEIGHT
  ) {
    const visible = screen.getAllDisplays().some((display) => {
      const area = display.workArea;
      return (
        saved.x !== undefined &&
        saved.y !== undefined &&
        saved.x < area.x + area.width - 80 &&
        saved.x + saved.width > area.x + 80 &&
        saved.y < area.y + area.height - 80 &&
        saved.y + saved.height > area.y + 80
      );
    });
    if (visible) {
      return { x: saved.x, y: saved.y, width: saved.width, height: saved.height };
    }
    return { width: saved.width, height: saved.height };
  }
  return { width: 1440, height: 920 };
}

function saveWindowBounds() {
  if (!mainWindow || mainWindow.isDestroyed() || SMOKE) return;
  const isMaximized = mainWindow.isMaximized();
  const bounds = isMaximized ? mainWindow.getNormalBounds() : mainWindow.getBounds();
  settings.windowBounds = bounds;
  settings.maximized = isMaximized;
  persistSettings();
}

function createWindow() {
  const isWindows = process.platform === 'win32';
  const windowOptions = {
    ...getSavedBounds(),
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    show: false,
    backgroundColor: '#14110f',
    title: SMOKE ? `${APP_NAME} (smoke test)` : APP_NAME,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      webSecurity: true
    }
  };

  if (isWindows || process.platform === 'linux') {
    windowOptions.titleBarStyle = 'hidden';
    windowOptions.titleBarOverlay = {
      color: '#14110f',
      symbolColor: '#e9e0d4',
      height: 48
    };
  } else {
    windowOptions.titleBarStyle = 'hiddenInset';
  }

  mainWindow = new BrowserWindow(windowOptions);
  mainWindow.setMenuBarVisibility(false);

  mainWindow.once('ready-to-show', () => {
    if (SMOKE) return;
    if (settings.maximized) mainWindow.maximize();
    mainWindow.show();
  });

  mainWindow.on('close', saveWindowBounds);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow.webContents.getURL();
    const isSameDocument = url === current || url.startsWith(`${current.split('#')[0]}#`);
    if (isSameDocument) return;
    if (DEV_URL && url.startsWith(DEV_URL)) return;
    event.preventDefault();
    if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
  });

  if (DEV_URL) {
    mainWindow.loadURL(DEV_URL);
  } else {
    mainWindow.loadFile(RENDERER_INDEX);
  }
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------

function registerIpc() {
  ipcMain.handle('dialog:open-file', async () => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Open Markdown',
        defaultPath: initialDirectory(),
        properties: ['openFile'],
        filters: MARKDOWN_FILTERS
      });
      if (result.canceled || !result.filePaths.length) return { canceled: true };
      const file = await readTextFile(result.filePaths[0]);
      rememberDirectory(file.filePath);
      addRecent(file.filePath);
      return { canceled: false, ...file };
    } catch (error) {
      return { error: error.message || 'Could not open file' };
    }
  });

  ipcMain.handle('file:read', async (_event, filePath) => {
    try {
      if (typeof filePath !== 'string' || !isReadableFile(filePath)) {
        return { ok: false, error: 'File not found or is not readable.' };
      }
      const file = await readTextFile(filePath);
      rememberDirectory(file.filePath);
      addRecent(file.filePath);
      return { ok: true, ...file };
    } catch (error) {
      return { ok: false, error: error.message || 'Could not read file' };
    }
  });

  ipcMain.handle('file:save', async (_event, payload) => {
    try {
      const filePath = payload && payload.filePath;
      if (typeof filePath !== 'string' || !filePath) {
        return { ok: false, error: 'No file path provided.' };
      }
      const saved = await writeTextFile(filePath, payload.content ?? '');
      rememberDirectory(saved);
      addRecent(saved);
      return { ok: true, filePath: saved, name: path.basename(saved) };
    } catch (error) {
      return { ok: false, error: error.message || 'Could not save file' };
    }
  });

  ipcMain.handle('file:save-as', async (_event, payload) => {
    try {
      const rawName = sanitizeFileName(payload && payload.defaultName, 'Untitled.md');
      const defaultName = path.extname(rawName) ? rawName : `${rawName}.md`;
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Save Markdown As',
        defaultPath: path.join(initialDirectory(), defaultName),
        filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }]
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      const target = ensureExtension(result.filePath, '.md');
      const saved = await writeTextFile(target, payload.content ?? '');
      rememberDirectory(saved);
      addRecent(saved);
      return { canceled: false, ok: true, filePath: saved, name: path.basename(saved) };
    } catch (error) {
      return { ok: false, error: error.message || 'Could not save file' };
    }
  });

  ipcMain.handle('file:save-html', async (_event, payload) => {
    try {
      const rawName = sanitizeFileName(payload && payload.defaultName, 'document.html');
      const defaultName = /\.html?$/i.test(rawName) ? rawName : `${rawName.replace(/\.md$/i, '')}.html`;
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Export HTML',
        defaultPath: path.join(initialDirectory(), defaultName),
        filters: HTML_FILTERS
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      const target = /\.html?$/i.test(result.filePath) ? result.filePath : `${result.filePath}.html`;
      const saved = await writeTextFile(target, payload.content ?? '');
      rememberDirectory(saved);
      return { canceled: false, ok: true, filePath: saved, name: path.basename(saved) };
    } catch (error) {
      return { ok: false, error: error.message || 'Could not export HTML' };
    }
  });

  ipcMain.handle('file:recent', async () => {
    return getRecent().map((filePath) => ({ path: filePath, name: path.basename(filePath) }));
  });

  ipcMain.handle('pdf:export', async (_event, payload) => {
    try {
      const rawName = sanitizeFileName(payload && payload.suggestedName, 'document.pdf');
      const defaultName = /\.pdf$/i.test(rawName) ? rawName : `${rawName.replace(/\.(md|markdown|txt)$/i, '')}.pdf`;
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Export PDF',
        defaultPath: path.join(initialDirectory(), defaultName),
        filters: PDF_FILTERS
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      const target = ensureExtension(result.filePath, '.pdf');
      const buffer = await queueExport(() => exportPdfToFile(payload, target));
      rememberDirectory(target);
      return { canceled: false, filePath: target, name: path.basename(target), bytes: buffer.bytes };
    } catch (error) {
      return { error: error.message || 'PDF export failed' };
    }
  });

  ipcMain.handle('shell:open-external', async (_event, url) => {
    try {
      if (typeof url !== 'string' || !/^(https?:|mailto:)/i.test(url)) return { ok: false };
      await shell.openExternal(url);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });

  ipcMain.handle('app:info', async () => ({
    version: app.getVersion(),
    platform: process.platform,
    electron: process.versions.electron,
    isPackaged: app.isPackaged
  }));

  ipcMain.handle('app:launch-file', async () => {
    const filePath = pendingOpenFile;
    pendingOpenFile = null;
    return filePath;
  });

  // The renderer never calls Google directly: doing the request in the main
  // process avoids CORS issues for the file:// packaged app.
  ipcMain.handle('ai:generate', async (_event, payload) => {
    try {
      const apiKey = payload && typeof payload.apiKey === 'string' ? payload.apiKey.trim() : '';
      const model = payload && payload.model === 'gemini-2.5-pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash';
      const system = payload && typeof payload.system === 'string' ? payload.system : '';
      const prompt = payload && typeof payload.prompt === 'string' ? payload.prompt : '';
      if (!apiKey) return { ok: false, status: 0, error: 'Missing Gemini API key.' };
      if (!prompt) return { ok: false, status: 0, error: 'Nothing to send.' };
      const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }] };
      if (system) body.system_instruction = { parts: [{ text: system }] };
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body)
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const message = (data && data.error && data.error.message) || `Gemini request failed with status ${response.status}`;
        return { ok: false, status: response.status, error: message };
      }
      const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      const text = Array.isArray(parts)
        ? parts.map((part) => (part && typeof part.text === 'string' ? part.text : '')).join('')
        : '';
      const blocked = data && data.promptFeedback && data.promptFeedback.blockReason;
      if (!text && blocked) return { ok: false, status: response.status, error: `The request was blocked (${blocked}).` };
      return { ok: true, status: response.status, text };
    } catch (error) {
      return { ok: false, status: 0, error: error && error.message ? error.message : 'Network request failed.' };
    }
  });

  ipcMain.on('print:view-ready', (event) => {
    const job = printJobs.get(event.sender.id);
    if (job) event.sender.send('print:payload', job.payload);
  });

  ipcMain.on('print:rendered', (event, result) => {
    const job = printJobs.get(event.sender.id);
    if (!job) return;
    if (result && result.ok) job.resolve();
    else job.reject(new Error((result && result.error) || 'Could not render print document'));
  });
}

// ---------------------------------------------------------------------------
// Smoke test (used by `npm run desktop:smoke` and release verification)
// ---------------------------------------------------------------------------

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      if (await check()) return true;
    } catch {
      /* renderer still loading */
    }
    await delay(120);
  }
  return false;
}

async function runSmokeTest() {
  const wc = mainWindow.webContents;
  try {
    const ready = await waitFor(
      () => wc.executeJavaScript("Boolean(window.__markflow && window.__markflow.getExportPayload)"),
      25000
    );
    if (!ready) throw new Error('Renderer did not expose the export hook in time');

    const previewReady = await waitFor(
      () => wc.executeJavaScript("Boolean(document.querySelector('#printable-content')?.textContent.includes('MARKFLOW_SMOKE_SENTINEL'))"),
      15000
    );
    if (!previewReady) throw new Error('Launch file content never reached the preview');

    const payload = await wc.executeJavaScript('window.__markflow.getExportPayload()');
    if (!payload || typeof payload.html !== 'string' || !payload.html.includes('MARKFLOW_SMOKE_SENTINEL')) {
      throw new Error('Export payload is missing document content');
    }
    if (typeof payload.css !== 'string' || !payload.css.includes('.markdown-preview')) {
      throw new Error('Export payload is missing theme CSS');
    }

    const outPath = path.join(os.tmpdir(), `markflow-smoke-${process.pid}.pdf`);
    const result = await queueExport(() => exportPdfToFile(payload, outPath));
    const pdf = await fsp.readFile(outPath);
    if (pdf.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Generated file is not a PDF');
    if (pdf.length < 3000) throw new Error(`Generated PDF is suspiciously small (${pdf.length} bytes)`);
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || [];

    const tmpMd = path.join(os.tmpdir(), `markflow-smoke-${process.pid}.md`);
    await writeTextFile(tmpMd, '# Smoke write\n');
    const readBack = await readTextFile(tmpMd);
    if (readBack.content !== '# Smoke write\n') throw new Error('File write/read round-trip failed');
    fs.rmSync(tmpMd, { force: true });

    // Exercise the real preload bridge + IPC handlers used by Save / Open.
    const ipcPath = path.join(os.tmpdir(), `markflow-smoke-ipc-${process.pid}.md`);
    const savedViaIpc = await wc.executeJavaScript(
      `window.markflow.saveFile(${JSON.stringify(ipcPath)}, ${JSON.stringify('# IPC smoke\n')})`
    );
    if (!savedViaIpc || !savedViaIpc.ok) throw new Error(`saveFile IPC failed: ${JSON.stringify(savedViaIpc)}`);
    const ipcDisk = await fsp.readFile(ipcPath, 'utf8');
    if (ipcDisk !== '# IPC smoke\n') throw new Error('saveFile IPC wrote unexpected content');
    const readViaIpc = await wc.executeJavaScript(`window.markflow.readFile(${JSON.stringify(ipcPath)})`);
    if (!readViaIpc || !readViaIpc.ok || readViaIpc.content !== '# IPC smoke\n') {
      throw new Error(`readFile IPC failed: ${JSON.stringify(readViaIpc)}`);
    }
    fs.rmSync(ipcPath, { force: true });
    settings.recent = settings.recent.filter((p) => p !== path.resolve(ipcPath));
    persistSettings();

    const report = {
      ok: true,
      version: app.getVersion(),
      packaged: app.isPackaged,
      pdfBytes: pdf.length,
      pdfPages: pages.length,
      resultBytes: result.bytes,
      ipcFileRoundTrip: true
    };
    fs.rmSync(outPath, { force: true });
    if (process.env.MARKFLOW_SMOKE_REPORT) {
      fs.writeFileSync(process.env.MARKFLOW_SMOKE_REPORT, JSON.stringify(report, null, 2), 'utf8');
    }
    console.log(
      `SMOKE_OK version=${app.getVersion()} pdfBytes=${pdf.length} pdfPages=${pages.length} resultBytes=${result.bytes}`
    );
    app.exit(0);
  } catch (error) {
    const message = error && error.stack ? error.stack : String(error);
    console.error('SMOKE_FAIL', message);
    if (process.env.MARKFLOW_SMOKE_REPORT) {
      try {
        fs.writeFileSync(process.env.MARKFLOW_SMOKE_REPORT, JSON.stringify({ ok: false, error: message }, null, 2), 'utf8');
      } catch {
        /* ignore report write failure */
      }
    }
    app.exit(1);
  }
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------

app.setName(APP_NAME);
if (SMOKE) {
  // Smoke tests use a throwaway profile so they never touch real settings and
  // can run even while the user already has MarkFlow open.
  app.setPath('userData', path.join(os.tmpdir(), 'markflow-smoke-profile'));
}
if (process.platform === 'win32' && !SMOKE) {
  app.setAppUserModelId('me.noblechicken.markflow');
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const filePath = findFileArg(argv);
    if (filePath) {
      openFilePathInApp(filePath);
      return;
    }
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    openFilePathInApp(filePath);
  });

  app.whenReady().then(() => {
    loadSettings();
    pendingOpenFile = findFileArg(process.argv);
    registerIpc();
    refreshMenu();
    createWindow();
    if (SMOKE) runSmokeTest();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
