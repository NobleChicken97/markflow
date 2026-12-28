import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, FolderOpen, Minus, Palette, Plus, Sparkles } from 'lucide-react';
import type { DocPrefs, ThemeId } from '../types';
import { PAGE_SIZES } from '../types';
import { buildPreviewCss, THEMES } from '../services/themes';
import type { ZoomSetting } from '../services/storage';

interface PreviewProps {
  html: string;
  prefs: DocPrefs;
  zoom: ZoomSetting;
  onZoomChange: (zoom: ZoomSetting) => void;
  onPrefsChange: (patch: Partial<DocPrefs>) => void;
  onOpenExternal: (url: string) => void;
  onInsertSample: () => void;
  onOpenFile: () => void;
}

const ZOOM_STEPS = [30, 40, 50, 60, 70, 75, 80, 90, 100, 110, 125, 150, 175];
const MM_TO_PX = 96 / 25.4;

export const Preview: React.FC<PreviewProps> = ({
  html,
  prefs,
  zoom,
  onZoomChange,
  onPrefsChange,
  onOpenExternal,
  onInsertSample,
  onOpenFile
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(0);
  const hasContent = html.trim().length > 0;

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const measure = () => setStageWidth(node.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const page = PAGE_SIZES[prefs.pageSize];
  const pageWidthPx = page.widthMm * MM_TO_PX;
  // 56px horizontal padding + a small buffer so a vertical scrollbar never
  // forces a horizontal scrollbar in fit mode.
  const fitScale = stageWidth > 0 ? Math.min(1, Math.max(0.28, (stageWidth - 60) / pageWidthPx)) : 1;
  const scale = zoom === 'fit' ? fitScale : zoom / 100;
  const zoomPercent = Math.round(scale * 100);

  const css = useMemo(() => buildPreviewCss(prefs), [prefs.theme, prefs.fontSize, prefs.lineHeight, prefs.customCss]);

  const stepZoom = (direction: -1 | 1) => {
    const current = zoomPercent;
    if (direction === 1) {
      const next = ZOOM_STEPS.find((step) => step > current + 1) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
      onZoomChange(next);
    } else {
      const lower = [...ZOOM_STEPS].reverse().find((step) => step < current - 1) ?? ZOOM_STEPS[0];
      onZoomChange(lower);
    }
  };

  const handleLinkClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest('a');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href) return;
    if (href.startsWith('#')) return; // In-page TOC / footnote link: let the browser scroll.
    event.preventDefault();
    const absolute = href.startsWith('//') ? `https:${href}` : href;
    if (/^(https?:|mailto:)/i.test(absolute)) onOpenExternal(absolute);
  };

  // Page-number footers live inside the bottom margin and need ~13 mm to fit,
  // matching the reserve applied by the PDF exporter.
  const effectiveBottomMm = prefs.pageNumbers ? Math.max(prefs.marginBottomMm, 13) : prefs.marginBottomMm;

  const paperStyle = {
    width: `${page.widthMm}mm`,
    minHeight: `${page.heightMm}mm`,
    paddingTop: `${prefs.marginTopMm}mm`,
    paddingRight: `${prefs.marginRightMm}mm`,
    paddingBottom: `${effectiveBottomMm}mm`,
    paddingLeft: `${prefs.marginLeftMm}mm`,
    zoom: scale
  } as React.CSSProperties;

  return (
    <section className="preview-pane" aria-label="Document preview">
      <style>{css}</style>
      <div className="preview-bar">
        <label className="preview-theme-picker" title="Document theme">
          <Palette size={14} aria-hidden="true" />
          <span className="sr-only">Document theme</span>
          <select
            className="mini-select"
            value={prefs.theme}
            onChange={(event) => onPrefsChange({ theme: event.target.value as ThemeId })}
          >
            {THEMES.map((theme) => (
              <option key={theme.id} value={theme.id}>
                {theme.name}
              </option>
            ))}
          </select>
        </label>

        <span className="preview-page-chip" title={page.label}>
          {prefs.pageSize} · {page.widthMm} × {page.heightMm} mm
        </span>

        <div className="preview-bar-spacer" />

        <div className="zoom-controls" role="group" aria-label="Preview zoom">
          <button
            type="button"
            className={`zoom-fit${zoom === 'fit' ? ' is-active' : ''}`}
            onClick={() => onZoomChange('fit')}
            aria-pressed={zoom === 'fit'}
            title="Fit page to window"
          >
            Fit
          </button>
          <button type="button" className="zoom-btn" onClick={() => stepZoom(-1)} aria-label="Zoom out" title="Zoom out">
            <Minus size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="zoom-value"
            onClick={() => onZoomChange(100)}
            title="Reset to 100%"
            aria-label={`Zoom ${zoomPercent} percent. Click to reset to 100 percent.`}
          >
            {zoomPercent}%
          </button>
          <button type="button" className="zoom-btn" onClick={() => stepZoom(1)} aria-label="Zoom in" title="Zoom in">
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="preview-scroll" ref={scrollRef} onClick={handleLinkClick}>
        {hasContent ? (
          <div className="preview-canvas">
            <article className="paper" style={paperStyle}>
              <div
                id="printable-content"
                className="markdown-preview"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            </article>
          </div>
        ) : (
          <div className="preview-empty">
            <div className="preview-empty-icon" aria-hidden="true">
              <FileText size={26} />
            </div>
            <h2>Your page is blank — for now</h2>
            <p>
              Start typing Markdown on the left, open a <code>.md</code> file, or load a starter to see the print
              themes in action.
            </p>
            <div className="preview-empty-actions">
              <button type="button" className="btn btn-primary" onClick={onInsertSample}>
                <Sparkles size={15} aria-hidden="true" />
                Load sample document
              </button>
              <button type="button" className="btn btn-secondary" onClick={onOpenFile}>
                <FolderOpen size={15} aria-hidden="true" />
                Open a file
              </button>
            </div>
            <p className="preview-empty-hint">
              Tip: drop a Markdown file anywhere in the window to open it.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
