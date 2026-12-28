// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extractFrontMatter, parseMarkdown, stripInlineMarkdown } from '../services/markdownService';

describe('parseMarkdown sanitization', () => {
  it('strips scripts, event handlers and dangerous embeds from raw HTML', () => {
    const html = parseMarkdown(
      '<script>window.__xss = 1</script>\n\n<img src="x" onerror="window.__xss = 2">\n\n<iframe src="https://evil.example"></iframe>\n\n<style>body{display:none}</style>\n\n<p>Safe</p>'
    );
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('<style');
    expect(html).toContain('Safe');
  });

  it('blocks javascript: urls in markdown and raw HTML links', () => {
    const html = parseMarkdown('[click](javascript:alert(1))\n\n<a href="javascript:alert(2)">raw</a>');
    // markdown-it leaves the invalid markdown link as literal text (no anchor),
    // and DOMPurify strips the dangerous href from the raw anchor.
    expect(html).not.toMatch(/href\s*=\s*["']?\s*javascript:/i);
    expect(html).toContain('<a>raw</a>');
    expect(html).not.toContain('<a href="javascript');
  });

  it('removes inline style attributes from raw HTML', () => {
    const html = parseMarkdown('<div style="position:fixed;inset:0">Overlay</div>');
    expect(html).not.toContain('style=');
    expect(html).toContain('Overlay');
  });
});

describe('parseMarkdown features', () => {
  it('keeps task lists as disabled checkboxes and wraps tables', () => {
    const tasks = parseMarkdown('- [x] Done\n- [ ] Todo');
    expect(tasks).toContain('contains-task-list');
    expect(tasks).toContain('type="checkbox"');
    expect(tasks).toContain('disabled');
    expect(tasks).toContain('checked');

    const table = parseMarkdown('| A | B |\n| --- | --- |\n| 1 | 2 |');
    expect(table).toContain('<div class="table-wrap"><table>');
    expect(table).toContain('</table></div>');
  });

  it('renders KaTeX inline and display math with layout styles preserved', () => {
    const inline = parseMarkdown('Energy is $E = mc^2$ exactly.');
    expect(inline).toContain('class="katex"');
    // KaTeX relies on inline styles for struts and superscript positioning.
    expect(inline).toContain('style="height:');
    expect(inline).toContain('top:-');
    expect(inline).toContain('msupsub');
    expect(inline).not.toContain('mf-math-');

    const display = parseMarkdown('$$\n\\int_0^1 x^2\\,dx = \\frac{1}{3}\n$$');
    expect(display).toContain('katex-display');
  });

  it('still strips inline styles from raw HTML while keeping trusted math styles', () => {
    const html = parseMarkdown('<span style="position:fixed;inset:0">raw</span>\n\n$x^2$');
    expect(html).toContain('>raw</span>');
    expect(html).not.toContain('position:fixed');
    expect(html).toContain('class="katex"');
    expect(html).toContain('style="height:');
  });

  it('renders containers, footnotes, TOC and collapsible details', () => {
    const containers = parseMarkdown('::: warning Watch out\nBody\n:::\n\n::: details More\nHidden\n:::');
    expect(containers).toContain('custom-container warning');
    expect(containers).toContain('Watch out');
    expect(containers).toContain('<details><summary>More</summary>');

    const notes = parseMarkdown('Claim[^1]\n\n[^1]: Source note');
    expect(notes).toContain('footnote-ref');
    expect(notes).toContain('footnotes');

    const toc = parseMarkdown('# One\n\n## Two\n\n[[toc]]');
    expect(toc).toContain('table-of-contents');

    const markup = parseMarkdown('==marked== H~2~O x^2^ :smile:');
    expect(markup).toContain('<mark>marked</mark>');
    expect(markup).toContain('<sub>2</sub>');
    expect(markup).toContain('<sup>2</sup>');
  });

  it('does not treat math delimiters inside code spans or fences as math', () => {
    const inline = parseMarkdown('Use `$x^2$` and `$y$` literally.');
    expect(inline).toContain('<code>$x^2$</code>');
    expect(inline).not.toContain('class="katex"');

    const fenced = parseMarkdown('```tex\n$E = mc^2$\n```');
    expect(fenced).toContain('$E = mc^2$');
    expect(fenced).not.toContain('class="katex"');
  });

  it('highlights fenced code with supported languages', () => {
    const html = parseMarkdown('```typescript\nconst a: number = 1;\n```');
    expect(html).toContain('class="hljs language-typescript"');
    expect(html).toContain('hljs-keyword');
  });
});

describe('extractFrontMatter', () => {
  it('parses quoted metadata and removes the block from content', () => {
    const result = extractFrontMatter("---\ntitle: \"My Great Doc\"\nauthor: 'Ada Lovelace'\ntoc: true\n---\n# Body\n\nText");
    expect(result.title).toBe('My Great Doc');
    expect(result.author).toBe('Ada Lovelace');
    expect(result.toc).toBe(true);
    expect(result.content.startsWith('# Body')).toBe(true);
  });

  it('handles CRLF front matter and falls back to the first H1', () => {
    const crlf = extractFrontMatter('---\r\ntitle: Windows Doc\r\n---\r\nHello');
    expect(crlf.title).toBe('Windows Doc');
    expect(crlf.content).toBe('Hello');

    const fallback = extractFrontMatter('## Sub\n\n# **Bold** heading\n\nText');
    expect(fallback.title).toBe('Bold heading');
    expect(fallback.content).toContain('## Sub');
  });

  it('strips inline markdown from titles', () => {
    expect(stripInlineMarkdown('**Bold** and `code` ==mark==')).toBe('Bold and code mark');
  });
});
