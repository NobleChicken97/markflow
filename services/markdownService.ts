import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js/lib/common';
import createDOMPurify from 'dompurify';
import { katex as katexPlugin } from '@mdit/plugin-katex';

// @ts-ignore - no types available
import taskLists from 'markdown-it-task-lists';
import footnote from 'markdown-it-footnote';
// @ts-ignore - no types available
import mark from 'markdown-it-mark';
// @ts-ignore - no types available
import sub from 'markdown-it-sub';
// @ts-ignore - no types available
import sup from 'markdown-it-sup';
// @ts-ignore - named export
import { full as emoji } from 'markdown-it-emoji';
// @ts-ignore - no types available
import tocDoneRight from 'markdown-it-toc-done-right';
import container from 'markdown-it-container';
// @ts-ignore - no types available
import deflist from 'markdown-it-deflist';
// @ts-ignore - no types available
import abbr from 'markdown-it-abbr';

const md: MarkdownIt = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: false,
  highlight(str: string, lang: string): string {
    const language = (lang || '').trim().split(/\s+/)[0].toLowerCase();
    if (language && hljs.getLanguage(language)) {
      try {
        const highlighted = hljs.highlight(str, { language, ignoreIllegals: true }).value;
        return `<pre class="hljs"><code class="hljs language-${md.utils.escapeHtml(language)}">${highlighted}</code></pre>`;
      } catch {
        /* fall through to escaped plaintext */
      }
    }
    return `<pre class="hljs"><code class="hljs">${md.utils.escapeHtml(str)}</code></pre>`;
  }
});

// 1. KaTeX - $inline$ and $$display$$ math (HTML output keeps the print self-contained).
md.use(katexPlugin, {
  output: 'html',
  strict: false,
  throwOnError: false,
  errorColor: '#b91c1c'
});

// 2. Task lists - disabled checkboxes so the preview behaves like paper.
md.use(taskLists, {
  enabled: false,
  label: true,
  labelAfter: false
});

// 3. Footnotes, 4. ==mark==, 5. H~2~O, 6. x^2^, 7. :emoji:
md.use(footnote);
md.use(mark);
md.use(sub);
md.use(sup);
md.use(emoji);

// 8. [[toc]] table of contents
md.use(tocDoneRight, {
  containerClass: 'table-of-contents',
  listType: 'ul',
  listClass: 'toc-list',
  itemClass: 'toc-item',
  linkClass: 'toc-link'
});

// 9. Definition lists, 10. Abbreviations
md.use(deflist);
md.use(abbr);

// 11. Custom containers - ::: tip / warning / danger / info / note / success
const containerTypes = ['warning', 'tip', 'danger', 'info', 'note', 'success'];
for (const type of containerTypes) {
  md.use(container as never, type, {
    validate(params: string): RegExpMatchArray | null {
      return params.trim().match(new RegExp(`^${type}\\s*(.*)$`));
    },
    render(tokens: { info: string; nesting: number }[], idx: number): string {
      const token = tokens[idx];
      const match = token.info.trim().match(new RegExp(`^${type}\\s*(.*)$`));
      if (token.nesting === 1) {
        const title = match && match[1] ? match[1] : type.charAt(0).toUpperCase() + type.slice(1);
        return `<div class="custom-container ${type}"><p class="custom-container-title">${md.utils.escapeHtml(title)}</p>\n`;
      }
      return '</div>\n';
    }
  });
}

// 12. Collapsible sections - ::: details Optional title
md.use(container as never, 'details', {
  validate(params: string): RegExpMatchArray | null {
    return params.trim().match(/^details\s+(.*)$/);
  },
  render(tokens: { info: string; nesting: number }[], idx: number): string {
    const token = tokens[idx];
    const match = token.info.trim().match(/^details\s+(.*)$/);
    if (token.nesting === 1) {
      const summary = match && match[1] ? md.utils.escapeHtml(match[1]) : 'Details';
      return `<details><summary>${summary}</summary>\n`;
    }
    return '</details>\n';
  }
});

const SANITIZE_CONFIG = {
  USE_PROFILES: { html: true, mathMl: true, svg: true },
  ADD_TAGS: ['details', 'summary', 'input', 'semantics', 'annotation', 'annotation-xml'],
  ADD_ATTR: ['target', 'rel', 'disabled', 'checked', 'type', 'open', 'colspan', 'rowspan', 'align', 'encoding'],
  FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form', 'link', 'meta', 'base'],
  FORBID_ATTR: ['style', 'srcset', 'onerror', 'onload', 'onclick', 'onmouseover'],
  ALLOW_DATA_ATTR: false
};

interface Sanitizer {
  sanitize: (dirty: string, config?: Record<string, unknown>) => string;
}

function createSanitizer(): Sanitizer {
  // In browsers the default export is a ready DOMPurify instance. Under Node
  // (unit tests with jsdom) it is a factory that needs the window object.
  const candidate = createDOMPurify as unknown as Sanitizer & ((win: Window) => Sanitizer);
  if (typeof candidate.sanitize === 'function') return candidate;
  if (typeof window === 'undefined') throw new Error('HTML sanitizer requires a browser environment');
  return candidate(window);
}

const purifier = createSanitizer();

// KaTeX positions fractions and superscripts with inline styles on its spans.
// Those styles must survive sanitization while untrusted raw HTML styles stay
// blocked, so math is rendered into placeholders during sanitization and the
// trusted KaTeX markup is restored afterwards.
interface MathEnv {
  mathStore?: Map<string, string>;
}

type RendererRule = (tokens: any[], idx: number, options: any, env: any, self: any) => string;

function makeMathStashRule(original: RendererRule): RendererRule {
  return (tokens, idx, options, env: MathEnv, self) => {
    const html = original(tokens, idx, options, env, self);
    const store = env.mathStore ?? (env.mathStore = new Map<string, string>());
    const key = `mf-math-${store.size}`;
    store.set(key, html);
    return `<span class="${key}"></span>`;
  };
}

const mathInlineRule = md.renderer.rules.math_inline as RendererRule | undefined;
const mathBlockRule = md.renderer.rules.math_block as RendererRule | undefined;
if (mathInlineRule) md.renderer.rules.math_inline = makeMathStashRule(mathInlineRule);
if (mathBlockRule) md.renderer.rules.math_block = makeMathStashRule(mathBlockRule);

/**
 * Parses Markdown to safe HTML. Raw HTML in the document passes through
 * DOMPurify so pasted or opened files cannot run scripts in the renderer.
 */
export function parseMarkdown(markdown: string): string {
  const env: MathEnv = {};
  const rendered = md.render(markdown || '', env);
  const clean = purifier.sanitize(rendered, SANITIZE_CONFIG);
  const withMath = env.mathStore
    ? clean.replace(/<span class="(mf-math-\d+)"><\/span>/g, (match, key: string) => env.mathStore?.get(key) ?? match)
    : clean;
  // Wide tables scroll inside their own box in the preview; the print CSS
  // releases that wrapper so tables can span printed pages.
  return withMath
    .replace(/<table(\s[^>]*)?>/gi, (match) => `<div class="table-wrap">${match}`)
    .replace(/<\/table>/gi, '</table></div>');
}

export interface FrontMatter {
  content: string;
  title?: string;
  author?: string;
  theme?: string;
  toc?: boolean;
}

const FRONT_MATTER_RE = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

function parseFrontMatterValue(block: string, key: string): string | undefined {
  const match = block.match(new RegExp(`^\\s*${key}\\s*:\\s*["']?([^"'\\r\\n]+?)["']?\\s*$`, 'im'));
  return match ? match[1].trim() : undefined;
}

export function stripInlineMarkdown(value: string): string {
  return value
    .replace(/==([^=]+)==/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .trim();
}

export function extractFrontMatter(markdown: string): FrontMatter {
  const source = (markdown || '').replace(/^\uFEFF/, '');
  const match = source.match(FRONT_MATTER_RE);

  if (match) {
    const block = match[1];
    const content = source.replace(FRONT_MATTER_RE, '');
    const tocRaw = parseFrontMatterValue(block, 'toc');
    return {
      content,
      title: parseFrontMatterValue(block, 'title'),
      author: parseFrontMatterValue(block, 'author'),
      theme: parseFrontMatterValue(block, 'theme'),
      toc: tocRaw ? /^true$/i.test(tocRaw) : undefined
    };
  }

  // Fall back to the first H1 as the document title.
  const h1Match = source.match(/^#[ \t]+(.+?)[ \t]*#*[ \t]*$/m);
  return {
    content: source,
    title: h1Match ? stripInlineMarkdown(h1Match[1]) : undefined
  };
}
