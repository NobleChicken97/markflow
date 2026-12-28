import type { DocPrefs, ExportPayload } from '../types';
import { buildDocumentCss } from './themes';

export const KATEX_CDN = 'https://cdn.jsdelivr.net/npm/katex@0.16.27/dist/katex.min.css';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ExportPayloadInput {
  html: string;
  prefs: DocPrefs;
  title: string;
  suggestedName: string;
}

export function buildExportPayload({ html, prefs, title, suggestedName }: ExportPayloadInput): ExportPayload {
  const safeTitle = (title || '').trim() || 'Document';
  return {
    html,
    css: buildDocumentCss(prefs),
    title: safeTitle,
    suggestedName,
    options: {
      pageSize: prefs.pageSize,
      landscape: false,
      marginTopMm: prefs.marginTopMm,
      marginRightMm: prefs.marginRightMm,
      marginBottomMm: prefs.marginBottomMm,
      marginLeftMm: prefs.marginLeftMm,
      pageNumbers: prefs.pageNumbers,
      title: safeTitle
    }
  };
}

function katexLinkIfNeeded(html: string): string {
  return html.includes('class="katex') ? `<link rel="stylesheet" href="${KATEX_CDN}" crossorigin="anonymous">` : '';
}

/**
 * Self-contained HTML file for sharing. Includes theme CSS and, when the
 * document has math, a KaTeX stylesheet link for online viewers.
 */
export function buildStandaloneHtml(payload: ExportPayload): string {
  const title = escapeHtml(payload.title);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${katexLinkIfNeeded(payload.html)}
<style>
html, body { margin: 0; padding: 0; background: #ffffff; }
body { padding: 40px 24px; }
.doc-shell { max-width: 820px; margin: 0 auto; }
@media print { body { padding: 0; } .doc-shell { max-width: none; margin: 0; } }
${payload.css}
</style>
</head>
<body>
<article class="doc-shell">
<div class="markdown-preview">
${payload.html}
</div>
</article>
</body>
</html>`;
}

/**
 * Browser fallback: a clean print window used when the desktop print pipeline
 * is not available. The user chooses "Save as PDF" in the print dialog.
 */
export function buildWebPrintHtml(payload: ExportPayload): string {
  const title = escapeHtml(payload.title);
  const o = payload.options;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
${katexLinkIfNeeded(payload.html)}
<style>
@page { size: ${o.pageSize}; margin: ${o.marginTopMm}mm ${o.marginRightMm}mm ${Math.max(o.marginBottomMm, 14)}mm ${o.marginLeftMm}mm; }
html, body { margin: 0; padding: 0; background: #ffffff; }
body { -webkit-print-color-adjust: exact; print-color-adjust: exact; print-color-adjust: exact; }
.screen-pad { max-width: 820px; margin: 0 auto; padding: 36px 24px; }
@media print { .screen-pad { max-width: none; margin: 0; padding: 0; } }
${payload.css}
.markdown-preview { background: transparent !important; }
</style>
</head>
<body>
<div class="screen-pad">
<div class="markdown-preview">
${payload.html}
</div>
</div>
<script>
window.addEventListener('load', function () {
  var images = Array.prototype.slice.call(document.images);
  var pending = images.filter(function (img) { return !img.complete; });
  var waited = 0;
  function finish() {
    setTimeout(function () { window.focus(); window.print(); }, 120);
  }
  function check() {
    waited += 50;
    if (pending.every(function (img) { return img.complete; }) || waited > 4000) { finish(); return; }
    setTimeout(check, 50);
  }
  var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(check, check);
});
</script>
</body>
</html>`;
}
