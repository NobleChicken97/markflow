// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { buildExportPayload, buildStandaloneHtml, buildWebPrintHtml, KATEX_CDN } from '../services/export';
import {
  DEFAULT_PREFS,
  loadAiKey,
  loadDraft,
  loadPrefs,
  loadSplit,
  loadZoom,
  sanitizeCustomCss,
  sanitizePrefs,
  saveAiKey,
  saveDraft,
  savePrefs,
  saveSplit,
  saveZoom
} from '../services/storage';
import { buildDocumentCss, buildPreviewCss, buildThemeCss, THEMES, THEME_IDS, THEME_META } from '../services/themes';

describe('export payloads', () => {
  const prefs = {
    ...DEFAULT_PREFS,
    theme: 'academic' as const,
    pageSize: 'Letter' as const,
    marginTopMm: 20,
    marginRightMm: 18,
    marginBottomMm: 22,
    marginLeftMm: 18,
    fontSize: 12,
    lineHeight: 1.8,
    pageNumbers: true
  };

  it('builds PDF options and theme CSS from preferences', () => {
    const payload = buildExportPayload({
      html: '<h1>Hello</h1>',
      prefs,
      title: '',
      suggestedName: 'hello.pdf'
    });
    expect(payload.title).toBe('Document');
    expect(payload.css).toContain('.markdown-preview');
    expect(payload.css).toContain('table-of-contents');
    expect(payload.options).toEqual({
      pageSize: 'Letter',
      landscape: false,
      marginTopMm: 20,
      marginRightMm: 18,
      marginBottomMm: 22,
      marginLeftMm: 18,
      pageNumbers: true,
      title: 'Document'
    });
  });

  it('builds a standalone HTML file with escaped title and theme CSS', () => {
    const payload = buildExportPayload({
      html: '<h1>Hello</h1>',
      prefs,
      title: 'Safe & <Sound>',
      suggestedName: 'doc.html'
    });
    const html = buildStandaloneHtml(payload);
    expect(html).toContain('<title>Safe &amp; &lt;Sound&gt;</title>');
    expect(html).toContain('class="markdown-preview"');
    expect(html).toContain('.markdown-preview');
    expect(html).not.toContain(KATEX_CDN);

    const mathHtml = buildStandaloneHtml({ ...payload, html: '<span class="katex">x</span>' });
    expect(mathHtml).toContain(KATEX_CDN);
  });

  it('builds the browser print fallback with @page size and margins', () => {
    const payload = buildExportPayload({ html: '<p>Hi</p>', prefs, title: 'Print', suggestedName: 'p.pdf' });
    const html = buildWebPrintHtml(payload);
    expect(html).toContain('size: Letter;');
    expect(html).toContain('margin: 20mm 18mm 22mm 18mm;');
    expect(html).toContain('window.print()');
    expect(html).toContain('.markdown-preview');
  });
});

describe('themes', () => {
  it('exposes metadata for every theme id', () => {
    expect(THEMES).toHaveLength(6);
    for (const id of THEME_IDS) {
      expect(THEME_META[id].name.length).toBeGreaterThan(2);
    }
  });

  it('generates scoped CSS for every theme and clamps typography values', () => {
    for (const id of THEME_IDS) {
      const css = buildThemeCss(id, { fontSize: 99, lineHeight: 0.1 });
      expect(css).toContain('.markdown-preview');
      expect(css).toContain('font-size: 14pt;');
      expect(css).toContain('line-height: 1.3;');
      expect(css).not.toContain('</style');
    }
  });

  it('includes sanitized custom CSS in previews and print documents', () => {
    const prefs = { ...DEFAULT_PREFS, customCss: '.markdown-preview h1 { color: teal; }' };
    expect(buildPreviewCss(prefs)).toContain('color: teal');
    expect(buildDocumentCss(prefs)).toContain('@media print');
  });
});

describe('storage sanitization', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('strips style breakout and remote imports from custom CSS', () => {
    const cleaned = sanitizeCustomCss('@import url("https://evil.example/x.css"); .markdown-preview{} </style><script>alert(1)</script>');
    expect(cleaned).not.toContain('@import');
    expect(cleaned).not.toContain('</style');
    expect(cleaned).not.toContain('<script');
    expect(sanitizeCustomCss('.markdown-preview { background: url(https://evil.example/x.png); }')).not.toContain('url(');
  });

  it('clamps out-of-range prefs and unknown enum values', () => {
    const prefs = sanitizePrefs({
      theme: 'nope' as never,
      pageSize: 'Tabloid' as never,
      marginTopMm: 999,
      marginLeftMm: -4,
      fontSize: 40,
      lineHeight: 9,
      pageNumbers: 'yes' as never,
      customCss: '@import "x"; .markdown-preview{}'
    });
    expect(prefs.theme).toBe('editorial');
    expect(prefs.pageSize).toBe('A4');
    expect(prefs.marginTopMm).toBe(35);
    expect(prefs.marginLeftMm).toBe(6);
    expect(prefs.fontSize).toBe(14);
    expect(prefs.lineHeight).toBe(2.1);
    expect(prefs.pageNumbers).toBe(true);
    expect(prefs.customCss).not.toContain('@import');
  });

  it('round-trips preferences through localStorage', () => {
    const prefs = { ...DEFAULT_PREFS, theme: 'modern' as const, pageSize: 'Legal' as const, fontSize: 12.5 };
    savePrefs(prefs);
    expect(loadPrefs()).toEqual(prefs);
  });

  it('round-trips autosaved drafts, API keys and view settings', () => {
    const draft = {
      markdown: '# Hello',
      savedContent: '# Old',
      filePath: 'C:\\docs\\note.md',
      fileName: 'note.md',
      savedAt: 123
    };
    saveDraft(draft);
    expect(loadDraft()).toEqual(draft);

    saveAiKey('  test-key-value  ');
    expect(loadAiKey()).toBe('test-key-value');
    saveAiKey('');
    expect(loadAiKey()).toBe('');

    saveSplit(62);
    expect(loadSplit()).toBe(62);
    saveZoom(125);
    expect(loadZoom()).toBe(125);
    saveZoom('fit');
    expect(loadZoom()).toBe('fit');
  });

  it('ignores corrupt or out-of-range view state', () => {
    window.localStorage.setItem('markflow:split:v1', '99');
    window.localStorage.setItem('markflow:zoom:v1', '999');
    window.localStorage.setItem('markflow:draft:v1', '{not json');
    expect(loadSplit()).toBe(50);
    expect(loadZoom()).toBe('fit');
    expect(loadDraft()).toBeNull();
  });
});
