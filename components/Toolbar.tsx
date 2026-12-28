import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  Ellipsis,
  FileCode,
  FileDown,
  FilePlus,
  FileText,
  FolderOpen,
  LoaderCircle,
  Save,
  Settings,
  Sparkles
} from 'lucide-react';
import type { RecentFile, TemplateDef } from '../types';
import { THEME_META } from '../services/themes';

interface ToolbarProps {
  docName: string;
  dirty: boolean;
  isDesktop: boolean;
  recent: RecentFile[];
  templates: TemplateDef[];
  activePanel: 'ai' | 'settings' | null;
  exporting: boolean;
  saving: boolean;
  onNew: (templateId: string) => void;
  onOpen: () => void;
  onOpenPath: (filePath: string) => void;
  onSave: () => void;
  onSaveAs: () => void;
  onExportPdf: () => void;
  onExportHtml: () => void;
  onToggleAi: () => void;
  onToggleSettings: () => void;
}

type MenuId = 'new' | 'open' | 'more' | null;

function BrandMark() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
      <path d="M6 3.2h8.4L19 7.8V19a1.6 1.6 0 0 1-1.6 1.6H6A1.6 1.6 0 0 1 4.4 19V4.8A1.6 1.6 0 0 1 6 3.2Z" fill="#f6f0e6" />
      <path d="M14.4 3.2v4.6H19" fill="none" stroke="#14110f" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M7.8 12.2h8.4M7.8 15.8h5.4" stroke="#b45309" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export const Toolbar: React.FC<ToolbarProps> = ({
  docName,
  dirty,
  isDesktop,
  recent,
  templates,
  activePanel,
  exporting,
  saving,
  onNew,
  onOpen,
  onOpenPath,
  onSave,
  onSaveAs,
  onExportPdf,
  onExportHtml,
  onToggleAi,
  onToggleSettings
}) => {
  const [menu, setMenu] = useState<MenuId>(null);

  useEffect(() => {
    if (!menu) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target || !target.closest('.dropdown')) setMenu(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menu]);

  const toggle = (id: Exclude<MenuId, null>) => setMenu((current) => (current === id ? null : id));

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <span className="brand-mark" aria-hidden="true">
          <BrandMark />
        </span>
        <span className="brand-name">MarkFlow</span>
        <span className="brand-tag">MD → PDF</span>
      </div>

      <div className={`doc-chip${dirty ? ' is-dirty' : ''}`} title={dirty ? 'Unsaved changes — your draft is autosaved locally' : 'All changes saved'}>
        <FileText size={13} aria-hidden="true" />
        <span className="doc-chip-name">{docName}</span>
        {dirty ? (
          <span className="dirty-dot" aria-label="Unsaved changes" />
        ) : (
          <Check size={13} className="saved-tick" aria-label="Saved" />
        )}
      </div>

      <div className="topbar-actions">
        <div className="dropdown">
          <button
            type="button"
            className={`btn btn-ghost${menu === 'new' ? ' is-open' : ''}`}
            onClick={() => toggle('new')}
            aria-haspopup="menu"
            aria-expanded={menu === 'new'}
            title="New document from a template (Ctrl+N)"
          >
            <FilePlus size={15} aria-hidden="true" />
            <span className="btn-label">New</span>
            <ChevronDown size={13} className="caret" aria-hidden="true" />
          </button>
          {menu === 'new' && (
            <div className="dropdown-menu templates-menu" role="menu" aria-label="New document templates">
              <div className="dropdown-heading">Start from a template</div>
              {templates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  role="menuitem"
                  className="menu-item template-item"
                  onClick={() => {
                    setMenu(null);
                    onNew(template.id);
                  }}
                >
                  <span
                    className="template-swatch"
                    aria-hidden="true"
                    style={{
                      background: template.theme ? THEME_META[template.theme].swatch[0] : 'transparent',
                      borderColor: template.theme ? THEME_META[template.theme].swatch[1] : '#6b5e52'
                    }}
                  />
                  <span className="menu-item-text">
                    <span className="menu-item-title">{template.name}</span>
                    <span className="menu-item-desc">{template.description}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="dropdown open-split">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onOpen}
            title="Open Markdown file (Ctrl+O)"
          >
            <FolderOpen size={15} aria-hidden="true" />
            <span className="btn-label">Open</span>
          </button>
          {recent.length > 0 && (
            <>
              <button
                type="button"
                className={`btn btn-ghost btn-caret-only${menu === 'open' ? ' is-open' : ''}`}
                onClick={() => toggle('open')}
                aria-haspopup="menu"
                aria-expanded={menu === 'open'}
                aria-label="Open recent files"
                title="Open recent files"
              >
                <ChevronDown size={13} className="caret" aria-hidden="true" />
              </button>
              {menu === 'open' && (
                <div className="dropdown-menu recent-menu" role="menu" aria-label="Recent files">
                  <div className="dropdown-heading">Recent files</div>
                  {recent.map((file) => (
                    <button
                      key={file.path}
                      type="button"
                      role="menuitem"
                      className="menu-item recent-item"
                      title={file.path}
                      onClick={() => {
                        setMenu(null);
                        onOpenPath(file.path);
                      }}
                    >
                      <FileText size={14} aria-hidden="true" className="menu-item-icon" />
                      <span className="menu-item-text">
                        <span className="menu-item-title">{file.name}</span>
                        <span className="menu-item-desc menu-item-path">{file.path}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <button type="button" className="btn btn-ghost btn-icon-mobile" onClick={onSave} title="Save (Ctrl+S)" aria-label="Save">
          {saving ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}
          <span className="btn-label">Save</span>
        </button>

        <div className="dropdown">
          <button
            type="button"
            className={`btn btn-ghost btn-square${menu === 'more' ? ' is-open' : ''}`}
            onClick={() => toggle('more')}
            aria-haspopup="menu"
            aria-expanded={menu === 'more'}
            aria-label="More file actions"
            title="More file actions"
          >
            <Ellipsis size={16} aria-hidden="true" />
          </button>
          {menu === 'more' && (
            <div className="dropdown-menu more-menu" role="menu" aria-label="More file actions">
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                onClick={() => {
                  setMenu(null);
                  onSaveAs();
                }}
              >
                <span className="menu-item-text">
                  <span className="menu-item-title">Save as…</span>
                  <span className="menu-item-desc">{isDesktop ? 'Write a Markdown copy to a new file' : 'Download a Markdown copy'}</span>
                </span>
                <kbd>Ctrl⇧S</kbd>
              </button>
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                onClick={() => {
                  setMenu(null);
                  onExportHtml();
                }}
              >
                <FileCode size={15} aria-hidden="true" className="menu-item-icon" />
                <span className="menu-item-text">
                  <span className="menu-item-title">Export HTML…</span>
                  <span className="menu-item-desc">Standalone web page with theme styles</span>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="topbar-spacer" />

      <div className="topbar-right">
        <button
          type="button"
          className={`btn btn-ghost${activePanel === 'ai' ? ' is-active' : ''}`}
          onClick={onToggleAi}
          aria-pressed={activePanel === 'ai'}
          title="AI assistant"
        >
          <Sparkles size={15} aria-hidden="true" />
          <span className="btn-label">AI</span>
        </button>
        <button
          type="button"
          className={`btn btn-ghost btn-square${activePanel === 'settings' ? ' is-active' : ''}`}
          onClick={onToggleSettings}
          aria-pressed={activePanel === 'settings'}
          aria-label="Settings"
          title="Settings (Ctrl+,)"
        >
          <Settings size={16} aria-hidden="true" />
        </button>
        <span className="topbar-divider" aria-hidden="true" />
        <button
          type="button"
          className="btn btn-primary"
          onClick={onExportPdf}
          disabled={exporting}
          aria-label="Export PDF"
          title="Export PDF (Ctrl+Shift+E)"
        >
          {exporting ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : <FileDown size={15} aria-hidden="true" />}
          <span>{exporting ? 'Exporting…' : 'Export PDF'}</span>
        </button>
      </div>
    </header>
  );
};
