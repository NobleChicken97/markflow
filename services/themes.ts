import type { DocPrefs, ThemeId } from '../types';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  description: string;
  /** Ink, accent and paper swatches for the picker. */
  swatch: [string, string, string];
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'editorial',
    name: 'Editorial',
    description: 'Warm tan accents and an ink banner heading — the MarkFlow signature.',
    swatch: ['#22333B', '#A9927D', '#F2F4F3']
  },
  {
    id: 'modern',
    name: 'Modern',
    description: 'Crisp spacing and confident blue accents for briefs and reports.',
    swatch: ['#0F172A', '#1D4ED8', '#F8FAFC']
  },
  {
    id: 'academic',
    name: 'Academic',
    description: 'Serif type, justified prose and three-line tables for papers.',
    swatch: ['#27272A', '#1E3A8A', '#FAFAFA']
  },
  {
    id: 'resume',
    name: 'Resume',
    description: 'Compact spacing and letter-spaced headings built for CVs.',
    swatch: ['#14213D', '#0F4C5C', '#F8FAFC']
  },
  {
    id: 'developer',
    name: 'Developer',
    description: 'Monospace headings and teal accents for technical docs.',
    swatch: ['#0F172A', '#0F766E', '#F1F5F9']
  },
  {
    id: 'elegant',
    name: 'Elegant',
    description: 'Magazine serif with bronze rules for letters and essays.',
    swatch: ['#1F1A17', '#9A6B2F', '#FAF6EF']
  }
];

export const THEME_IDS = THEMES.map((theme) => theme.id);

export const THEME_META: Record<ThemeId, ThemeMeta> = THEMES.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<ThemeId, ThemeMeta>
);

const SANS =
  "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, Roboto, 'Helvetica Neue', Arial, sans-serif";
const SERIF = "Georgia, Cambria, 'Times New Roman', 'Liberation Serif', serif";
const PALATINO = "'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";
const MONO =
  "'Cascadia Code', 'Cascadia Mono', Consolas, 'JetBrains Mono', 'SFMono-Regular', Menlo, monospace";

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

const BASE_CSS = (prefs: Pick<DocPrefs, 'fontSize' | 'lineHeight'>): string => {
  const fontSize = clampNumber(prefs.fontSize, 9, 14, 11);
  const lineHeight = clampNumber(prefs.lineHeight, 1.3, 2.1, 1.65);
  return `
.markdown-preview {
  --rd: 6px;
  box-sizing: border-box;
  font-family: var(--font-body, ${SANS});
  font-size: ${fontSize}pt;
  line-height: ${lineHeight};
  color: var(--ink, #1c1917);
  background: #ffffff;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
  /* break-word (not anywhere) so KaTeX's min-content layouts keep their width. */
  overflow-wrap: break-word;
  hyphens: auto;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
.markdown-preview *, .markdown-preview *::before, .markdown-preview *::after { box-sizing: border-box; }
.markdown-preview > :first-child { margin-top: 0 !important; }
.markdown-preview > :last-child { margin-bottom: 0 !important; }

/* Headings */
.markdown-preview h1, .markdown-preview h2, .markdown-preview h3,
.markdown-preview h4, .markdown-preview h5, .markdown-preview h6 {
  font-family: var(--font-heading, var(--font-body, ${SANS}));
  line-height: 1.22;
  color: var(--ink, #1c1917);
  break-after: avoid;
  page-break-after: avoid;
  text-wrap: balance;
}
.markdown-preview h1 { font-size: 1.85em; font-weight: 800; margin: 0 0 .7em; }
.markdown-preview h2 { font-size: 1.36em; font-weight: 700; margin: 1.6em 0 .6em; }
.markdown-preview h3 { font-size: 1.12em; font-weight: 700; margin: 1.25em 0 .45em; }
.markdown-preview h4 { font-size: 1em; font-weight: 700; margin: 1.05em 0 .4em; }
.markdown-preview h5 { font-size: .92em; font-weight: 700; margin: .9em 0 .3em; }
.markdown-preview h6 { font-size: .86em; font-weight: 700; margin: .85em 0 .3em; text-transform: uppercase; letter-spacing: .05em; color: var(--muted, #57534e); }

/* Text */
.markdown-preview p { margin: 0 0 .78em; orphans: 3; widows: 3; }
.markdown-preview a { color: var(--link, var(--accent, #1d4ed8)); text-decoration-line: underline; text-decoration-thickness: 1px; text-underline-offset: 2px; overflow-wrap: anywhere; }
.markdown-preview strong { font-weight: 700; }
.markdown-preview em { font-style: italic; }
.markdown-preview del { text-decoration: line-through; opacity: .72; }
.markdown-preview mark { background: var(--mark-bg, #fde68a); color: inherit; padding: 0 .2em; border-radius: 2px; }
.markdown-preview sub, .markdown-preview sup { font-size: .72em; line-height: 0; position: relative; vertical-align: baseline; }
.markdown-preview sup { top: -.5em; }
.markdown-preview sub { bottom: -.25em; }
.markdown-preview abbr { text-decoration: underline dotted; cursor: help; }
.markdown-preview hr { border: none; border-top: 1px solid var(--rule, #d6d3d1); margin: 1.6em 0; }
.markdown-preview img { max-width: 100%; height: auto; border-radius: var(--rd); break-inside: avoid; page-break-inside: avoid; }

/* Lists */
.markdown-preview ul, .markdown-preview ol { margin: .55em 0 .9em; padding-left: 1.55em; }
.markdown-preview li { margin: .24em 0; break-inside: avoid; page-break-inside: avoid; }
.markdown-preview li > p { margin: 0 0 .35em; }
.markdown-preview li > p:last-child { margin-bottom: 0; }
.markdown-preview li > ul, .markdown-preview li > ol { margin: .22em 0 .32em; }
.markdown-preview ul > li::marker { color: var(--accent, #1d4ed8); }
.markdown-preview ol > li::marker { color: var(--accent, #1d4ed8); font-weight: 600; }
.markdown-preview .contains-task-list { list-style: none; padding-left: .15em; }
.markdown-preview .task-list-item { list-style: none; margin-left: 0; }
.markdown-preview .task-list-item::marker { content: ''; }
.markdown-preview .task-list-item-checkbox,
.markdown-preview .task-list-item input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  width: .95em;
  height: .95em;
  margin: 0 .5em 0 0;
  vertical-align: -.1em;
  border: 1.5px solid var(--accent, #1d4ed8);
  border-radius: 3px;
  background: #ffffff;
  position: relative;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.markdown-preview .task-list-item-checkbox:checked,
.markdown-preview .task-list-item input[type="checkbox"]:checked { background: var(--accent, #1d4ed8); }
.markdown-preview .task-list-item-checkbox:checked::after,
.markdown-preview .task-list-item input[type="checkbox"]:checked::after {
  content: '';
  position: absolute;
  left: 3px;
  top: .5px;
  width: 4px;
  height: 8px;
  border: solid #ffffff;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
.markdown-preview .task-list-item-label { display: inline; }

/* Blockquotes */
.markdown-preview blockquote {
  margin: .95em 0;
  padding: .65em .95em;
  background: var(--accent-soft, #f8fafc);
  border: 1px solid var(--rule, #e2e8f0);
  border-radius: var(--rd);
  color: var(--muted, #475569);
  break-inside: avoid;
  page-break-inside: avoid;
}
.markdown-preview blockquote > :first-child { margin-top: 0; }
.markdown-preview blockquote > :last-child { margin-bottom: 0; }
.markdown-preview blockquote p { margin-bottom: .4em; }

/* Code */
.markdown-preview code {
  font-family: var(--font-mono, ${MONO});
  font-size: .86em;
  background: var(--code-inline-bg, #f3f4f6);
  color: var(--code-inline-fg, #111827);
  border: 1px solid var(--code-inline-border, #e5e7eb);
  border-radius: 4px;
  padding: .1em .36em;
  overflow-wrap: anywhere;
}
.markdown-preview pre {
  margin: .95em 0;
  padding: .85em 1em;
  background: var(--code-bg, #0f172a);
  color: var(--code-fg, #e2e8f0);
  border: 1px solid var(--code-border, transparent);
  border-radius: var(--rd);
  overflow-x: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  tab-size: 2;
  break-inside: avoid;
  page-break-inside: avoid;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.markdown-preview pre code,
.markdown-preview pre code.hljs {
  display: block;
  background: transparent !important;
  color: inherit;
  border: none;
  padding: 0;
  border-radius: 0;
  font-family: var(--font-mono, ${MONO});
  font-size: .82em;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.markdown-preview pre code.hljs { overflow-x: visible; }

/* Tables */
.markdown-preview .table-wrap { margin: .95em 0; overflow-x: auto; border-radius: var(--rd); }
.markdown-preview table { width: 100%; border-collapse: collapse; border-spacing: 0; font-size: .9em; line-height: 1.5; background: #ffffff; break-inside: auto; }
.markdown-preview thead { display: table-header-group; }
.markdown-preview tr { break-inside: avoid; page-break-inside: avoid; }
.markdown-preview th, .markdown-preview td { padding: .46em .68em; text-align: left; vertical-align: top; border: 1px solid var(--table-border, #cbd5e1); overflow-wrap: anywhere; }
.markdown-preview th { font-weight: 700; background: var(--table-head-bg, #0f172a); color: var(--table-head-fg, #f8fafc); }
.markdown-preview tbody tr:nth-child(even) td { background: var(--table-alt, #f8fafc); }

/* Footnotes */
.markdown-preview .footnotes { margin-top: 2em; padding-top: .7em; border-top: 1px solid var(--rule, #d6d3d1); font-size: .86em; color: var(--muted, #57534e); }
.markdown-preview .footnotes-sep { display: none; }
.markdown-preview .footnote-ref { text-decoration: none; font-weight: 700; color: var(--link, var(--accent)); }
.markdown-preview .footnote-backref { text-decoration: none; font-weight: 700; }
.markdown-preview .footnotes p { margin-bottom: .25em; }

/* Definition lists */
.markdown-preview dl { margin: .95em 0; }
.markdown-preview dt { font-weight: 700; color: var(--ink, #1c1917); margin-top: .55em; }
.markdown-preview dd { margin: .15em 0 .35em 1.35em; color: var(--muted, #475569); }

/* Table of contents */
.markdown-preview .table-of-contents { margin: .95em 0 1.2em; padding: .75em 1em; background: var(--accent-soft, #f8fafc); border: 1px solid var(--rule, #e2e8f0); border-radius: var(--rd); font-size: .92em; break-inside: avoid; }
.markdown-preview .table-of-contents::before { content: 'Contents'; display: block; font-weight: 700; color: var(--ink, #1c1917); margin-bottom: .35em; padding-bottom: .3em; border-bottom: 1px solid var(--rule, #e2e8f0); }
.markdown-preview .toc-list { margin: 0; padding: 0; list-style: none; }
.markdown-preview .toc-list .toc-list { margin: .15em 0 .2em .95em; padding: 0; }
.markdown-preview .toc-item { margin: .14em 0; }
.markdown-preview .toc-item::marker { content: ''; }
.markdown-preview .toc-link { text-decoration: none; color: var(--link, var(--accent)); }
.markdown-preview .toc-link:hover { text-decoration: underline; }

/* Custom containers (::: tip / warning / danger / info / note / success) */
.markdown-preview .custom-container { margin: 1em 0; padding: .7em .95em; border: 1px solid var(--rule, #e2e8f0); border-radius: var(--rd); background: var(--accent-soft, #f8fafc); break-inside: avoid; page-break-inside: avoid; }
.markdown-preview .custom-container > :first-child { margin-top: 0; }
.markdown-preview .custom-container > :last-child { margin-bottom: 0; }
.markdown-preview .custom-container-title { font-weight: 700; margin-bottom: .3em; display: flex; align-items: center; gap: .45em; }
.markdown-preview .custom-container-title::before { content: ''; width: .55em; height: .55em; border-radius: 50%; background: currentColor; display: inline-block; flex: none; }
.markdown-preview .custom-container.info { background: #eff6ff; border-color: #bfdbfe; color: #1e3a5f; }
.markdown-preview .custom-container.info .custom-container-title { color: #1d4ed8; }
.markdown-preview .custom-container.tip, .markdown-preview .custom-container.success { background: #f0fdf4; border-color: #bbf7d0; color: #14351f; }
.markdown-preview .custom-container.tip .custom-container-title, .markdown-preview .custom-container.success .custom-container-title { color: #15803d; }
.markdown-preview .custom-container.warning, .markdown-preview .custom-container.note { background: #fffbeb; border-color: #fde68a; color: #422006; }
.markdown-preview .custom-container.warning .custom-container-title, .markdown-preview .custom-container.note .custom-container-title { color: #b45309; }
.markdown-preview .custom-container.danger { background: #fef2f2; border-color: #fecaca; color: #450a0a; }
.markdown-preview .custom-container.danger .custom-container-title { color: #b91c1c; }
.markdown-preview .custom-container p { color: inherit; }

/* Collapsible details */
.markdown-preview details { margin: .95em 0; padding: .6em .85em; background: var(--accent-soft, #f8fafc); border: 1px solid var(--rule, #e2e8f0); border-radius: var(--rd); break-inside: avoid; }
.markdown-preview details > summary { font-weight: 700; color: var(--ink, #1c1917); cursor: pointer; }
.markdown-preview details[open] > summary { margin-bottom: .4em; padding-bottom: .3em; border-bottom: 1px solid var(--rule, #e2e8f0); }
.markdown-preview details > :last-child { margin-bottom: 0; }

/* Math (KaTeX) */
.markdown-preview .katex { font-size: 1.08em; overflow-wrap: normal; hyphens: none; }
.markdown-preview .katex-display { margin: .95em 0; padding: .7em .6em; background: var(--accent-soft, #f8fafc); border: 1px solid var(--rule, #e2e8f0); border-radius: var(--rd); overflow-x: auto; overflow-y: hidden; break-inside: avoid; page-break-inside: avoid; }
.markdown-preview .katex-display > .katex { text-align: center; }
.markdown-preview .katex-error { color: #b91c1c !important; }

@media (max-width: 640px) {
  .markdown-preview h1 { font-size: 1.55em; }
  .markdown-preview h2 { font-size: 1.24em; }
}
`;
};

const THEME_CSS: Record<ThemeId, string> = {
  editorial: `
.markdown-preview {
  --ink: #1c1917;
  --muted: #5E503F;
  --accent: #8a5a2b;
  --accent-soft: #f7f3ec;
  --link: #22333B;
  --rule: #d9cbb8;
  --code-bg: #22333B;
  --code-fg: #F2F4F3;
  --code-border: #16232a;
  --code-inline-bg: #f3eee6;
  --code-inline-fg: #22333B;
  --code-inline-border: #ded2c1;
  --table-head-bg: #22333B;
  --table-head-fg: #F2F4F3;
  --table-border: #c9b8a2;
  --table-alt: #f8f5f0;
  --mark-bg: #f1d9ad;
  --font-body: ${SANS};
  --font-heading: ${SANS};
  --font-mono: ${MONO};
}
.markdown-preview h1 {
  background: #22333B;
  color: #F2F4F3;
  padding: .6em .78em;
  border-radius: 5px;
  font-size: 1.68em;
  font-weight: 800;
  letter-spacing: -.012em;
  margin: 0 0 1.05em;
}
.markdown-preview h2 {
  font-size: 1.34em;
  font-weight: 700;
  color: #22333B;
  border-bottom: 2px solid #A9927D;
  padding-bottom: .26em;
  margin: 1.65em 0 .65em;
}
.markdown-preview h3 { font-size: 1.12em; color: #5E503F; }
.markdown-preview h4 { color: #5E503F; text-transform: uppercase; letter-spacing: .05em; font-size: .9em; }
.markdown-preview strong { color: #22333B; background: #f2e7d7; padding: 0 .18em; border-radius: 2px; }
.markdown-preview p { text-align: justify; }
.markdown-preview blockquote { background: #f7f3ed; border-color: #d9cbb8; color: #3f362e; font-style: italic; }
.markdown-preview th, .markdown-preview td { border-color: #c9b8a2; }
.markdown-preview th { border-color: #22333B; }
.markdown-preview hr { border-top: 2px solid #22333B; }
`,
  modern: `
.markdown-preview {
  --ink: #0f172a;
  --muted: #475569;
  --accent: #1d4ed8;
  --accent-soft: #f8fafc;
  --link: #1d4ed8;
  --rule: #dbe3ee;
  --code-bg: #0f172a;
  --code-fg: #e2e8f0;
  --code-border: #1e293b;
  --code-inline-bg: #f1f5f9;
  --code-inline-fg: #0f172a;
  --code-inline-border: #e2e8f0;
  --table-head-bg: #f1f5f9;
  --table-head-fg: #0f172a;
  --table-border: #cfd8e3;
  --table-alt: #f8fafc;
  --mark-bg: #bfdbfe;
  --font-body: ${SANS};
  --font-heading: ${SANS};
  --font-mono: ${MONO};
}
.markdown-preview h1 {
  font-size: 2.02em;
  font-weight: 800;
  letter-spacing: -.025em;
  line-height: 1.12;
  padding-bottom: .32em;
  border-bottom: 2px solid #0f172a;
  margin-bottom: .62em;
}
.markdown-preview h2 { font-size: 1.4em; letter-spacing: -.012em; margin-top: 1.7em; }
.markdown-preview h3 { font-size: 1.08em; color: #1e40af; }
.markdown-preview h4 { font-size: .96em; color: #334155; }
.markdown-preview blockquote { background: #f8fafc; border-color: #dbe3ee; color: #334155; }
.markdown-preview th { font-size: .8em; text-transform: uppercase; letter-spacing: .045em; }
.markdown-preview hr { border-top: 1px solid #cbd5e1; }
.markdown-preview .katex-display { background: #f8fafc; }
`,
  academic: `
.markdown-preview {
  --ink: #1f1f1f;
  --muted: #52525b;
  --accent: #1e3a8a;
  --accent-soft: #fafafa;
  --link: #1e3a8a;
  --rule: #d4d4d8;
  --code-bg: #27272a;
  --code-fg: #f4f4f5;
  --code-border: #18181b;
  --code-inline-bg: #f4f4f5;
  --code-inline-fg: #27272a;
  --code-inline-border: #e4e4e7;
  --table-head-bg: #f4f4f5;
  --table-head-fg: #18181b;
  --table-border: #a1a1aa;
  --table-alt: #fafafa;
  --mark-bg: #fef08a;
  --font-body: ${SERIF};
  --font-heading: ${SERIF};
  --font-mono: ${MONO};
}
.markdown-preview h1 {
  text-align: center;
  font-size: 1.82em;
  font-weight: 700;
  letter-spacing: .004em;
  padding-bottom: .42em;
  border-bottom: 1px solid #a1a1aa;
  margin-bottom: .5em;
}
.markdown-preview h2 { font-size: 1.3em; margin: 1.65em 0 .5em; }
.markdown-preview h3 { font-size: 1.08em; font-style: italic; color: #27272a; }
.markdown-preview h4 { font-size: .98em; font-variant: small-caps; letter-spacing: .03em; }
.markdown-preview p { text-align: justify; }
.markdown-preview blockquote { font-style: italic; background: #fafafa; border-color: #e4e4e7; color: #3f3f46; }
.markdown-preview table { border-top: 2px solid #3f3f46; border-bottom: 2px solid #3f3f46; }
.markdown-preview th { background: transparent; color: #18181b; border: none; border-bottom: 1.5px solid #3f3f46; }
.markdown-preview td { border: none; border-bottom: 1px solid #e4e4e7; background: transparent; }
.markdown-preview tbody tr:nth-child(even) td { background: transparent; }
.markdown-preview hr { border-top: 1px solid #a1a1aa; }
.markdown-preview .katex-display { background: #ffffff; }
`,
  resume: `
.markdown-preview {
  --ink: #172033;
  --muted: #4b5563;
  --accent: #0f4c5c;
  --accent-soft: #f2f9fa;
  --link: #0f4c5c;
  --rule: #cbd5e1;
  --code-bg: #0f172a;
  --code-fg: #e2e8f0;
  --code-border: #1e293b;
  --code-inline-bg: #f1f5f9;
  --code-inline-fg: #14213D;
  --code-inline-border: #dbe3ee;
  --table-head-bg: #14213D;
  --table-head-fg: #ffffff;
  --table-border: #cbd5e1;
  --table-alt: #f8fafc;
  --mark-bg: #fde68a;
  --font-body: ${SANS};
  --font-heading: ${SANS};
  --font-mono: ${MONO};
}
.markdown-preview h1 {
  text-align: center;
  font-size: 1.9em;
  font-weight: 800;
  letter-spacing: .12em;
  text-transform: uppercase;
  color: #14213D;
  margin: 0 0 .18em;
}
.markdown-preview h1 + p { text-align: center; color: var(--muted); font-size: .94em; margin-bottom: 1.1em; }
.markdown-preview h2 {
  font-size: .92em;
  font-weight: 700;
  letter-spacing: .12em;
  text-transform: uppercase;
  color: #0f4c5c;
  border-bottom: 1.5px solid #0f4c5c;
  padding-bottom: .26em;
  margin: 1.42em 0 .5em;
}
.markdown-preview h3 { font-size: 1.02em; color: #14213D; margin: .85em 0 .2em; }
.markdown-preview h4 { font-size: .92em; color: #0f4c5c; margin: .7em 0 .2em; }
.markdown-preview p { margin-bottom: .45em; }
.markdown-preview ul, .markdown-preview ol { margin: .25em 0 .65em; }
.markdown-preview li { margin: .15em 0; }
.markdown-preview blockquote { background: #f8fafc; border-color: #cbd5e1; padding: .45em .8em; margin: .6em 0; }
.markdown-preview .table-wrap, .markdown-preview table { margin: .6em 0; font-size: .86em; }
.markdown-preview th { letter-spacing: .03em; }
.markdown-preview hr { margin: .9em 0; }
.markdown-preview .katex-display, .markdown-preview .custom-container, .markdown-preview .table-of-contents, .markdown-preview details { margin: .6em 0; }
`,
  developer: `
.markdown-preview {
  --ink: #0f172a;
  --muted: #475569;
  --accent: #0f766e;
  --accent-soft: #f0fdfa;
  --link: #0f766e;
  --rule: #cbd5e1;
  --code-bg: #0f172a;
  --code-fg: #e2e8f0;
  --code-border: #1e293b;
  --code-inline-bg: #f1f5f9;
  --code-inline-fg: #0f766e;
  --code-inline-border: #cbd5e1;
  --table-head-bg: #0f172a;
  --table-head-fg: #f1f5f9;
  --table-border: #cbd5e1;
  --table-alt: #f8fafc;
  --mark-bg: #99f6e4;
  --font-body: ${SANS};
  --font-heading: ${SANS};
  --font-mono: ${MONO};
}
.markdown-preview h1, .markdown-preview h2, .markdown-preview h3, .markdown-preview h4 {
  font-family: ${MONO};
  letter-spacing: -.01em;
}
.markdown-preview h1 { font-size: 1.48em; font-weight: 700; padding-bottom: .4em; border-bottom: 1px dashed #94a3b8; margin-bottom: .9em; }
.markdown-preview h1::before { content: '# '; color: var(--accent); }
.markdown-preview h2 { font-size: 1.16em; color: #0f766e; margin: 1.6em 0 .55em; }
.markdown-preview h2::before { content: '## '; color: #94a3b8; font-weight: 500; }
.markdown-preview h3 { font-size: 1em; margin: 1.2em 0 .4em; }
.markdown-preview h3::before { content: '### '; color: #94a3b8; font-weight: 500; }
.markdown-preview h4 { font-size: .9em; color: #334155; }
.markdown-preview h4::before { content: '#### '; color: #94a3b8; font-weight: 500; }
.markdown-preview blockquote { background: #f8fafc; border-color: #cbd5e1; color: #334155; }
.markdown-preview th { font-family: ${MONO}; font-weight: 600; font-size: .84em; }
.markdown-preview hr { border-top: 1px dashed #94a3b8; }
.markdown-preview .katex-display { background: #f8fafc; }
`,
  elegant: `
.markdown-preview {
  --ink: #211b17;
  --muted: #6b5d51;
  --accent: #8a5a22;
  --accent-soft: #faf6ef;
  --link: #7c5322;
  --rule: #d9c9b4;
  --code-bg: #26211c;
  --code-fg: #f3ece2;
  --code-border: #3a322a;
  --code-inline-bg: #f6f1e8;
  --code-inline-fg: #7c5322;
  --code-inline-border: #e2d6c4;
  --table-head-bg: #f3ece0;
  --table-head-fg: #211b17;
  --table-border: #cdbca6;
  --table-alt: #fbf8f2;
  --mark-bg: #f3dfb0;
  --font-body: ${PALATINO};
  --font-heading: ${PALATINO};
  --font-mono: ${MONO};
}
.markdown-preview h1 {
  text-align: center;
  font-size: 2em;
  font-weight: 700;
  font-style: italic;
  letter-spacing: .004em;
  margin: 0 0 .95em;
}
.markdown-preview h1::after { content: ''; display: block; width: 52px; height: 2px; background: #9a6b2f; margin: .42em auto 0; }
.markdown-preview h2 { font-size: 1.32em; font-weight: 700; padding-bottom: .24em; border-bottom: 1px solid #d9c9b4; margin: 1.7em 0 .65em; }
.markdown-preview h3 { font-size: 1.09em; font-style: italic; color: #5b4636; }
.markdown-preview h4 { font-size: .95em; letter-spacing: .06em; text-transform: uppercase; color: #7c5322; }
.markdown-preview p { text-align: justify; }
.markdown-preview blockquote { text-align: center; font-style: italic; background: #fbf8f2; border-color: #d9c9b4; padding: 1em 1.4em; color: #4a3b2e; }
.markdown-preview th { font-weight: 700; letter-spacing: .02em; }
.markdown-preview hr { width: 42%; margin: 1.7em auto; border-top: 1px solid #cdbca6; }
.markdown-preview .katex-display { background: #fbf8f2; }
`
};

/** CSS appended only in the PDF print window (exported PDFs). */
export const PRINT_EXTRA_CSS = `
@media print {
  .table-wrap { overflow: visible !important; }
  .markdown-preview { max-width: none !important; width: 100% !important; margin: 0 !important; padding: 0 !important; background: transparent !important; }
  .markdown-preview a { text-decoration: underline; }
}
`;

export function buildThemeCss(theme: ThemeId, prefs: Pick<DocPrefs, 'fontSize' | 'lineHeight'>): string {
  const themeCss = THEME_CSS[theme] ?? THEME_CSS.editorial;
  return `${BASE_CSS(prefs)}\n${themeCss}`;
}

export function buildPreviewCss(prefs: DocPrefs): string {
  return `${buildThemeCss(prefs.theme, prefs)}\n${prefs.customCss || ''}`;
}

/** Combines the theme CSS with custom CSS and print-specific rules for PDF export. */
export function buildDocumentCss(prefs: DocPrefs): string {
  const custom = prefs.customCss ? `\n${prefs.customCss}\n` : '\n';
  return `${buildThemeCss(prefs.theme, prefs)}\n${custom}${PRINT_EXTRA_CSS}`;
}
