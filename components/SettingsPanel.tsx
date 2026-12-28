import React, { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X
} from 'lucide-react';
import type { DocPrefs, PageSizeId, ThemeId } from '../types';
import { PAGE_SIZES } from '../types';
import { THEMES } from '../services/themes';

interface SettingsPanelProps {
  prefs: DocPrefs;
  appVersion: string;
  apiKey: string;
  isDesktop: boolean;
  onPrefsChange: (patch: Partial<DocPrefs>) => void;
  onResetPrefs: () => void;
  onSaveApiKey: (key: string) => void;
  onOpenExternal: (url: string) => void;
  onClose: () => void;
  notify: (kind: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

const MARGIN_PRESETS = [
  { label: 'Narrow', value: 12 },
  { label: 'Standard', value: 16 },
  { label: 'Wide', value: 22 }
];

interface MarginInputProps {
  side: string;
  value: number;
  onCommit: (value: number) => void;
}

const MarginInput: React.FC<MarginInputProps> = ({ side, value, onCommit }) => {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.round(Math.min(35, Math.max(6, parsed)));
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <label className="margin-field">
      <span>{side}</span>
      <span className="number-input-wrap">
        <input
          type="number"
          className="number-input"
          min={6}
          max={35}
          step={1}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
        <span className="unit">mm</span>
      </span>
    </label>
  );
};

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  prefs,
  appVersion,
  apiKey,
  isDesktop,
  onPrefsChange,
  onResetPrefs,
  onSaveApiKey,
  onOpenExternal,
  onClose,
  notify
}) => {
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    setKeyDraft(apiKey);
  }, [apiKey]);

  const saveKey = () => {
    const trimmed = keyDraft.trim();
    if (!trimmed) {
      notify('warning', 'Paste a Gemini API key first.');
      return;
    }
    onSaveApiKey(trimmed);
    notify('success', 'Gemini API key saved on this device.');
  };

  const clearKey = () => {
    onSaveApiKey('');
    setKeyDraft('');
    notify('info', 'Gemini API key removed from this device.');
  };

  const resetAll = () => {
    if (!window.confirm('Reset themes, PDF layout and custom AI styling to their defaults?')) return;
    onResetPrefs();
    notify('info', 'Preferences reset to defaults.');
  };

  const linkProps = (url: string) => ({
    onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      onOpenExternal(url);
    }
  });

  return (
    <aside className="side-panel settings-panel" aria-label="Settings">
      <div className="side-panel-header">
        <div className="side-panel-title">
          <span className="side-panel-icon" aria-hidden="true">
            <SlidersHorizontal size={16} />
          </span>
          <div>
            <h2>Settings</h2>
            <p>Document look, PDF layout and AI access</p>
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings" title="Close">
          <X size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="side-panel-body">
        <section className="settings-section" aria-labelledby="settings-theme">
          <h3 className="settings-heading" id="settings-theme">
            <Palette size={15} aria-hidden="true" />
            Document theme
          </h3>
          <div className="theme-list" role="group" aria-label="Document theme">
            {THEMES.map((theme) => {
              const active = prefs.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  className={`theme-card${active ? ' is-active' : ''}`}
                  onClick={() => onPrefsChange({ theme: theme.id as ThemeId })}
                  aria-pressed={active}
                >
                  <span className="theme-swatch" aria-hidden="true">
                    <span className="theme-swatch-strip">
                      <i style={{ background: theme.swatch[0] }} />
                      <i style={{ background: theme.swatch[1] }} />
                      <i style={{ background: theme.swatch[2] }} />
                    </span>
                    <span className="theme-swatch-aa">Aa</span>
                  </span>
                  <span className="theme-card-text">
                    <span className="theme-card-name">
                      {theme.name}
                      {active && <Check size={14} aria-hidden="true" />}
                    </span>
                    <span className="theme-card-desc">{theme.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="settings-section" aria-labelledby="settings-pdf">
          <h3 className="settings-heading" id="settings-pdf">
            <SlidersHorizontal size={15} aria-hidden="true" />
            PDF layout
          </h3>

          <label className="field">
            <span className="field-label">Page size</span>
            <select
              className="select-input"
              value={prefs.pageSize}
              onChange={(event) => onPrefsChange({ pageSize: event.target.value as PageSizeId })}
            >
              {(Object.keys(PAGE_SIZES) as PageSizeId[]).map((id) => (
                <option key={id} value={id}>
                  {PAGE_SIZES[id].label}
                </option>
              ))}
            </select>
          </label>

          <div className="field">
            <div className="field-label-row">
              <span className="field-label">Margins</span>
              <div className="segmented" role="group" aria-label="Margin presets">
                {MARGIN_PRESETS.map((preset) => {
                  const active =
                    prefs.marginTopMm === preset.value &&
                    prefs.marginRightMm === preset.value &&
                    prefs.marginBottomMm === preset.value &&
                    prefs.marginLeftMm === preset.value;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      className={`segmented-btn${active ? ' is-active' : ''}`}
                      onClick={() =>
                        onPrefsChange({
                          marginTopMm: preset.value,
                          marginRightMm: preset.value,
                          marginBottomMm: preset.value,
                          marginLeftMm: preset.value
                        })
                      }
                      aria-pressed={active}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="margin-grid">
              {(['Top', 'Right', 'Bottom', 'Left'] as const).map((side) => (
                <MarginInput
                  key={side}
                  side={side}
                  value={prefs[`margin${side}Mm` as keyof DocPrefs] as number}
                  onCommit={(value) => onPrefsChange({ [`margin${side}Mm`]: value } as Partial<DocPrefs>)}
                />
              ))}
            </div>
          </div>

          <label className="field">
            <span className="field-label-row">
              <span className="field-label">Body text size</span>
              <span className="field-value">{prefs.fontSize} pt</span>
            </span>
            <input
              type="range"
              className="range-input"
              min={9}
              max={14}
              step={0.5}
              value={prefs.fontSize}
              onChange={(event) => onPrefsChange({ fontSize: Number(event.target.value) })}
            />
          </label>

          <label className="field">
            <span className="field-label-row">
              <span className="field-label">Line height</span>
              <span className="field-value">{prefs.lineHeight.toFixed(2)}</span>
            </span>
            <input
              type="range"
              className="range-input"
              min={1.3}
              max={2.1}
              step={0.05}
              value={prefs.lineHeight}
              onChange={(event) => onPrefsChange({ lineHeight: Number(event.target.value) })}
            />
          </label>

          <label className="switch-row">
            <span>
              <span className="field-label">Page numbers in PDF</span>
              <span className="field-hint">
                Adds the document title and “Page X of Y” to the footer. The footer reserves at least 13 mm at the
                bottom.
              </span>
            </span>
            <span className="switch">
              <input
                type="checkbox"
                checked={prefs.pageNumbers}
                onChange={(event) => onPrefsChange({ pageNumbers: event.target.checked })}
              />
              <span className="switch-track" aria-hidden="true" />
            </span>
          </label>
        </section>

        <section className="settings-section" aria-labelledby="settings-ai">
          <h3 className="settings-heading" id="settings-ai">
            <Sparkles size={15} aria-hidden="true" />
            AI assistant
          </h3>
          <p className="settings-copy">
            Bring your own Google Gemini API key. It stays on this device and is only sent to Google when you make an
            AI request.
          </p>
          <div className="key-row">
            <input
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
          <div className="key-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={saveKey}>
              <KeyRound size={14} aria-hidden="true" />
              Save key
            </button>
            {apiKey && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearKey}>
                Remove
              </button>
            )}
            <a
              className="link-btn"
              href="https://aistudio.google.com/app/apikey"
              {...linkProps('https://aistudio.google.com/app/apikey')}
            >
              Get a key ↗
            </a>
          </div>
          {apiKey && (
            <p className="field-hint key-saved-note">
              <Check size={13} aria-hidden="true" /> A key is saved on this device.
            </p>
          )}
        </section>

        <section className="settings-section" aria-labelledby="settings-css">
          <h3 className="settings-heading" id="settings-css">
            <Palette size={15} aria-hidden="true" />
            Custom style
          </h3>
          {prefs.customCss ? (
            <>
              <p className="settings-copy">AI-generated CSS overrides are active on top of the selected theme.</p>
              <details className="settings-details">
                <summary>View CSS overrides</summary>
                <pre>{prefs.customCss}</pre>
              </details>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  onPrefsChange({ customCss: '' });
                  notify('info', 'Custom style removed.');
                }}
              >
                Remove custom style
              </button>
            </>
          ) : (
            <p className="settings-copy">
              No custom CSS is active. Open the AI assistant and choose <strong>Design style</strong> to generate
              print-safe overrides for the current theme.
            </p>
          )}
        </section>

        <section className="settings-section" aria-labelledby="settings-keys">
          <h3 className="settings-heading" id="settings-keys">
            Keyboard shortcuts
          </h3>
          <dl className="shortcut-list">
            <div><dt>New document</dt><dd><kbd>Ctrl</kbd> <kbd>N</kbd></dd></div>
            <div><dt>Open file</dt><dd><kbd>Ctrl</kbd> <kbd>O</kbd></dd></div>
            <div><dt>Save</dt><dd><kbd>Ctrl</kbd> <kbd>S</kbd></dd></div>
            <div><dt>Save as</dt><dd><kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>S</kbd></dd></div>
            <div><dt>Export PDF</dt><dd><kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>E</kbd></dd></div>
            <div><dt>Bold · Italic · Link</dt><dd><kbd>Ctrl</kbd> <kbd>B</kbd> / <kbd>I</kbd> / <kbd>K</kbd></dd></div>
            <div><dt>Settings</dt><dd><kbd>Ctrl</kbd> <kbd>,</kbd></dd></div>
          </dl>
        </section>

        <section className="settings-section settings-about" aria-labelledby="settings-about">
          <h3 className="settings-heading" id="settings-about">
            About
          </h3>
          <p className="about-name">MarkFlow <span>v{appVersion}</span></p>
          <p className="settings-copy">
            A focused Markdown to PDF studio. Built by Arpan Goyal. {isDesktop ? 'Desktop edition with native PDF export.' : 'Web edition.'}
          </p>
          <div className="about-links">
            <a href="https://github.com/NobleChicken97/markflow" {...linkProps('https://github.com/NobleChicken97/markflow')}>
              GitHub
            </a>
            <a href="https://www.linkedin.com/in/arpangoyal97/" {...linkProps('https://www.linkedin.com/in/arpangoyal97/')}>
              LinkedIn
            </a>
            <a href="mailto:arpangoyal2005@gmail.com" {...linkProps('mailto:arpangoyal2005@gmail.com')}>
              Email
            </a>
            <span className="about-license">MIT License</span>
          </div>
          <button type="button" className="btn btn-ghost btn-sm reset-btn" onClick={resetAll}>
            <RotateCcw size={14} aria-hidden="true" />
            Reset preferences to defaults
          </button>
        </section>
      </div>
    </aside>
  );
};
