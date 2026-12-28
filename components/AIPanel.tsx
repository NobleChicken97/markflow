import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Sparkles,
  WandSparkles,
  X
} from 'lucide-react';
import type { DocPrefs, ToastKind } from '../types';
import {
  AIRequestError,
  generateStyleCss,
  improveMarkdown,
  QUICK_IMPROVE_PROMPTS,
  QUICK_STYLE_PROMPTS
} from '../services/aiService';
import { THEME_META } from '../services/themes';

interface AIPanelProps {
  markdown: string;
  prefs: DocPrefs;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  onApplyMarkdown: (next: string) => void;
  onUndoAiMarkdown: () => void;
  canUndoAi: boolean;
  onApplyCss: (css: string) => void;
  onClearCss: () => void;
  onOpenSettings: () => void;
  onOpenExternal: (url: string) => void;
  onClose: () => void;
  notify: (kind: ToastKind, message: string) => void;
}

type Mode = 'improve' | 'style';

interface AIResult {
  mode: Mode;
  text: string;
  /** Editor content when the request was sent, to detect edits made while waiting. */
  sourceMarkdown: string;
}

export const AIPanel: React.FC<AIPanelProps> = ({
  markdown,
  prefs,
  apiKey,
  onSaveApiKey,
  onApplyMarkdown,
  onUndoAiMarkdown,
  canUndoAi,
  onApplyCss,
  onClearCss,
  onOpenSettings,
  onOpenExternal,
  onClose,
  notify
}) => {
  const [mode, setMode] = useState<Mode>('improve');
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AIResult | null>(null);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const keyRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    setKeyDraft(apiKey);
  }, [apiKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (apiKey) inputRef.current?.focus();
      else keyRef.current?.focus();
    }, 240);
    return () => window.clearTimeout(timer);
  }, [apiKey]);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setInstruction('');
    setError(null);
    setResult(null);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const run = async (request: string) => {
    const goal = request.trim();
    if (!goal || busy) return;
    if (!apiKey.trim()) {
      setError('Add your Gemini API key above to use the assistant.');
      keyRef.current?.focus();
      return;
    }
    const requestId = ++requestIdRef.current;
    const sourceMarkdown = markdown;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      if (mode === 'improve') {
        const revised = await improveMarkdown(apiKey, sourceMarkdown, goal);
        if (requestId === requestIdRef.current) setResult({ mode, text: revised, sourceMarkdown });
      } else {
        const css = await generateStyleCss(apiKey, prefs.theme, goal);
        if (requestId === requestIdRef.current) setResult({ mode, text: css, sourceMarkdown });
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      const message = err instanceof AIRequestError ? err.message : err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setError(message);
    } finally {
      if (requestId === requestIdRef.current) setBusy(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void run(instruction);
  };

  const handleComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void run(instruction);
    }
  };

  const saveKey = () => {
    const trimmed = keyDraft.trim();
    if (!trimmed) {
      notify('warning', 'Paste a Gemini API key first.');
      keyRef.current?.focus();
      return;
    }
    onSaveApiKey(trimmed);
    notify('success', 'Gemini API key saved on this device.');
  };

  const applyResult = () => {
    if (!result) return;
    if (result.mode === 'improve') {
      if (
        result.sourceMarkdown !== markdown &&
        !window.confirm('The document changed while Gemini was working. Replace your current content with this revision?')
      ) {
        return;
      }
      onApplyMarkdown(result.text);
      notify('success', 'AI edit applied to the editor.');
    } else {
      onApplyCss(result.text);
      notify('success', 'Custom style applied to the document.');
    }
    setResult(null);
    setInstruction('');
  };

  const quickPrompts = mode === 'improve' ? QUICK_IMPROVE_PROMPTS : QUICK_STYLE_PROMPTS;
  const themeName = THEME_META[prefs.theme].name;
  const improveDisabled = busy || !apiKey.trim() || !markdown.trim();

  return (
    <aside className="side-panel ai-panel" aria-label="AI assistant">
      <div className="side-panel-header">
        <div className="side-panel-title">
          <span className="side-panel-icon" aria-hidden="true">
            <Sparkles size={16} />
          </span>
          <div>
            <h2>AI Assistant</h2>
            <p>Gemini · uses your own API key</p>
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close AI assistant" title="Close">
          <X size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="side-tabs" role="tablist" aria-label="AI mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'improve'}
          className={`side-tab${mode === 'improve' ? ' is-active' : ''}`}
          onClick={() => switchMode('improve')}
        >
          <WandSparkles size={14} aria-hidden="true" />
          Improve writing
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'style'}
          className={`side-tab${mode === 'style' ? ' is-active' : ''}`}
          onClick={() => switchMode('style')}
        >
          <Sparkles size={14} aria-hidden="true" />
          Design style
        </button>
      </div>

      <div className="side-panel-body">
        {!apiKey && (
          <div className="ai-setup">
            <div className="ai-setup-title">
              <KeyRound size={15} aria-hidden="true" />
              Connect Gemini
            </div>
            <p>
              The AI assistant runs on your own Google Gemini API key. It is stored only on this device and sent
              directly to Google when you ask for help.
            </p>
            <div className="ai-key-row">
              <input
                ref={keyRef}
                type={showKey ? 'text' : 'password'}
                className="text-input"
                value={keyDraft}
                onChange={(event) => setKeyDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    saveKey();
                  }
                }}
                placeholder="Paste Gemini API key"
                autoComplete="off"
                spellCheck={false}
                aria-label="Gemini API key"
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowKey((value) => !value)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                title={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
            <div className="ai-setup-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={saveKey}>
                Save key
              </button>
              <button
                type="button"
                className="link-btn"
                onClick={() => onOpenExternal('https://aistudio.google.com/app/apikey')}
              >
                Get a free key ↗
              </button>
            </div>
          </div>
        )}

        {apiKey && (
          <div className="ai-key-line">
            <span className="ai-key-status">
              <Check size={13} aria-hidden="true" /> Key saved on this device
            </span>
            <button type="button" className="link-btn" onClick={onOpenSettings}>
              Manage
            </button>
          </div>
        )}

        <div className="ai-intro">
          {mode === 'improve' ? (
            <p>
              Ask for an edit and review the revised Markdown before it replaces anything in your editor. Your
              front matter and structure are preserved.
            </p>
          ) : (
            <p>
              Describe a look and get CSS overrides scoped to the <strong>{themeName}</strong> theme. The result is
              added on top of the current theme when you apply it.
            </p>
          )}
        </div>

        {mode === 'style' && prefs.customCss && (
          <div className="ai-active-css">
            <span>A custom style is currently active on this document.</span>
            <button type="button" className="link-btn danger" onClick={onClearCss}>
              Remove custom style
            </button>
          </div>
        )}

        <div className="ai-section-label">One-tap requests</div>
        <div className="ai-chips">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="ai-chip"
              disabled={busy || !apiKey.trim() || (mode === 'improve' && !markdown.trim())}
              onClick={() => {
                setInstruction(prompt);
                void run(prompt);
              }}
              title={!apiKey.trim() ? 'Add your Gemini API key first' : prompt}
            >
              {prompt}
            </button>
          ))}
        </div>

        {error && (
          <div className="ai-error" role="alert">
            <CircleAlert size={15} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {busy && (
          <div className="ai-loading" role="status" aria-live="polite">
            <div className="ai-loading-title">
              <LoaderCircle size={15} className="spin" aria-hidden="true" />
              {mode === 'improve' ? 'Revising your Markdown…' : 'Designing CSS overrides…'}
            </div>
            <div className="ai-skeleton" aria-hidden="true">
              <span style={{ width: '92%' }} />
              <span style={{ width: '78%' }} />
              <span style={{ width: '86%' }} />
              <span style={{ width: '54%' }} />
            </div>
          </div>
        )}

        {result && !busy && (
          <div className="ai-result" role="region" aria-label="AI result">
            <div className="ai-result-head">
              <span>{result.mode === 'improve' ? 'Suggested revision' : 'Generated CSS'}</span>
              <span className="ai-result-meta">
                {result.text.length.toLocaleString()} chars
              </span>
            </div>
            <pre className="ai-result-body">{result.text}</pre>
            {result.mode === 'improve' && (
              <p className="ai-result-note">
                Applying replaces your editor content. You can undo the AI edit until the next change.
              </p>
            )}
            <div className="ai-result-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={applyResult}>
                {result.mode === 'improve' ? 'Replace in editor' : 'Apply style'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setResult(null)}>
                Discard
              </button>
            </div>
          </div>
        )}

        {canUndoAi && (
          <button type="button" className="link-btn ai-undo" onClick={onUndoAiMarkdown} disabled={busy}>
            ↺ Undo the last AI edit to the editor
          </button>
        )}
      </div>

      <form className="ai-composer" onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          className="ai-input"
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          onKeyDown={handleComposerKeyDown}
          placeholder={
            mode === 'improve'
              ? 'e.g. Tighten the intro and fix the tone…'
              : 'e.g. Make headings navy with more spacing…'
          }
          rows={2}
          disabled={busy}
          aria-label={mode === 'improve' ? 'Editing instruction' : 'Style instruction'}
        />
        <div className="ai-composer-row">
          <span className="ai-composer-hint">Enter to send · Shift+Enter for a new line</span>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={busy || !instruction.trim() || !apiKey.trim()}
          >
            {busy ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
            {busy ? 'Working…' : 'Send'}
          </button>
        </div>
      </form>
    </aside>
  );
};
