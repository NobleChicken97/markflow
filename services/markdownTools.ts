/**
 * Pure Markdown helpers: tidy/auto-format, document statistics and cursor math.
 */

type LineType =
  | 'start'
  | 'blank'
  | 'heading'
  | 'paragraph'
  | 'list'
  | 'blockquote'
  | 'fence-open'
  | 'fence-close'
  | 'table'
  | 'hr'
  | 'container-open'
  | 'container-close'
  | 'def'
  | 'fn'
  | 'html';

const TABLE_SEPARATOR_RE = /^[ ]{0,3}\|?[ \t]*:?-{3,}:?(?:[ \t]*\|[ \t]*:?-{3,}:?)+[ \t]*\|?[ \t]*$/;
const LIST_RE = /^([ \t]*)([-*+]|\d{1,9}[.)])([ \t]+)(.*)$/;
const HEADING_RE = /^[ ]{0,3}(#{1,6})[ \t]+(.*)$/;
const HR_RE = /^[ ]{0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const FENCE_OPEN_RE = /^[ ]{0,3}(`{3,}|~{3,})(.*)$/;
const SETEXT_RE = /^[ ]{0,3}(=+|-+)[ \t]*$/;

function classifyOutsideFence(raw: string, inTable: boolean): { type: LineType; text: string } {
  const heading = raw.match(HEADING_RE);
  if (heading) {
    const content = heading[2].trim().replace(/[ \t]+#+[ \t]*$/, '').trim();
    return { type: 'heading', text: `${heading[1]} ${content}` };
  }

  if (inTable) {
    return { type: 'table', text: raw.trim() };
  }

  if (HR_RE.test(raw)) {
    return { type: 'hr', text: '---' };
  }

  if (/^[ ]{0,3}>/.test(raw)) {
    const normalized = raw.replace(/^[ ]{0,3}(>+)[ \t]?/, (_m, markers: string) => `${markers.split('').join(' ')} `);
    return { type: 'blockquote', text: normalized.replace(/[ \t]+$/, '') };
  }

  const list = raw.match(LIST_RE);
  if (list) {
    const indent = list[1].replace(/\t/g, '  ');
    const marker = /^\d/.test(list[2]) ? `${list[2].replace(/[.)]$/, '')}.` : '-';
    const content = list[4].replace(/[ \t]+$/, '');
    return { type: 'list', text: `${indent}${marker} ${content}` };
  }

  if (/^[ ]{0,3}:::\s*[A-Za-z-]+/.test(raw)) {
    return { type: 'container-open', text: raw.trim() };
  }
  if (/^[ ]{0,3}:::\s*$/.test(raw)) {
    return { type: 'container-close', text: ':::' };
  }

  if (/^[ ]{0,3}\[\^[^\]]+\]:/.test(raw)) {
    return { type: 'fn', text: raw.replace(/[ \t]+$/, '') };
  }
  if (/^[ ]{0,3}:[ \t]+\S/.test(raw)) {
    return { type: 'def', text: raw.replace(/[ \t]+$/, '') };
  }

  if (/^[ ]{0,3}<[A-Za-z!/?]/.test(raw)) {
    return { type: 'html', text: raw.replace(/[ \t]+$/, '') };
  }

  // Preserve intentional Markdown hard breaks (two trailing spaces).
  const hasHardBreak = /[ \t]{2,}$/.test(raw);
  const trimmed = raw.replace(/[ \t]+$/, '');
  return { type: 'paragraph', text: hasHardBreak ? `${trimmed}  ` : trimmed };
}

function needsBlankLine(prevType: LineType, currType: LineType): boolean {
  if (prevType === 'container-open') return false;
  if (currType === 'def' || prevType === 'def') {
    // Definition-list continuation must stay adjacent to its term.
    return false;
  }
  if (prevType === currType && ['list', 'table', 'blockquote', 'fn', 'html'].includes(currType)) {
    return false;
  }
  const blockStarters: LineType[] = [
    'heading',
    'list',
    'blockquote',
    'fence-open',
    'table',
    'hr',
    'container-open',
    'container-close',
    'html',
    'fn'
  ];
  const blockEnders: LineType[] = [
    'heading',
    'list',
    'blockquote',
    'fence-close',
    'table',
    'hr',
    'container-close',
    'html',
    'fn'
  ];
  return blockStarters.includes(currType) || blockEnders.includes(prevType);
}

function findTableLines(lines: string[], fenced: boolean[]): Set<number> {
  const tableLines = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    if (fenced[i] || !TABLE_SEPARATOR_RE.test(lines[i])) continue;
    let top = i - 1;
    while (top >= 0 && !fenced[top] && lines[top].includes('|') && lines[top].trim() !== '') {
      tableLines.add(top);
      top--;
    }
    if (top === i - 1) continue; // a separator needs a header row above it
    tableLines.add(i);
    let bottom = i + 1;
    while (bottom < lines.length && !fenced[bottom] && lines[bottom].includes('|') && lines[bottom].trim() !== '') {
      tableLines.add(bottom);
      bottom++;
    }
  }
  return tableLines;
}

/**
 * Tidies Markdown without touching fenced code blocks or front matter:
 * normalizes headings, bullet markers, list spacing, spacing around blocks,
 * blank-line runs and trailing whitespace.
 */
export function autoFormatMarkdown(input: string): string {
  const normalized = (input || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  let lines = normalized.split('\n');

  const out: string[] = [];
  let prevType: LineType = 'start';

  // Preserve leading YAML front matter verbatim.
  let frontMatterEnd = -1;
  if (lines[0]?.trim() === '---') {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === '---') {
        frontMatterEnd = i;
        break;
      }
    }
  }
  if (frontMatterEnd > 0) {
    for (let i = 0; i <= frontMatterEnd; i++) out.push(lines[i]);
    lines = lines.slice(frontMatterEnd + 1);
    // Drop blank lines right after front matter and restore exactly one separator.
    while (lines.length && lines[0].trim() === '') lines.shift();
    if (lines.length > 0) out.push('');
    prevType = 'blank';
  }

  // Pre-mark lines inside fenced code blocks so table detection skips them.
  const fenced: boolean[] = new Array(lines.length).fill(false);
  {
    let fence: { char: string; length: number } | null = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (fence) {
        fenced[i] = true;
        const close = line.match(/^[ ]{0,3}(`{3,}|~{3,})[ \t]*$/);
        if (close && close[1][0] === fence.char && close[1].length >= fence.length) fence = null;
      } else {
        const open = line.match(FENCE_OPEN_RE);
        if (open && !(open[1][0] === '`' && open[2].includes('`'))) {
          fence = { char: open[1][0], length: open[1].length };
          fenced[i] = true;
        }
      }
    }
  }
  const tableLines = findTableLines(lines, fenced);

  let fence: { char: string; length: number } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];

    // Inside fenced code: copy verbatim until the closing fence.
    if (fence) {
      out.push(raw);
      const close = raw.match(/^[ ]{0,3}(`{3,}|~{3,})[ \t]*$/);
      if (close && close[1][0] === fence.char && close[1].length >= fence.length) {
        fence = null;
        prevType = 'fence-close';
      }
      continue;
    }

    if (raw.trim() === '') {
      if (out.length > 0 && out[out.length - 1] !== '') out.push('');
      prevType = 'blank';
      continue;
    }

    const openFence = raw.match(FENCE_OPEN_RE);
    if (openFence && !(openFence[1][0] === '`' && openFence[2].includes('`'))) {
      if (out.length > 0 && prevType !== 'blank' && needsBlankLine(prevType, 'fence-open')) out.push('');
      fence = { char: openFence[1][0], length: openFence[1].length };
      const info = openFence[2].trim();
      out.push(info ? `${openFence[1]}${info}` : openFence[1]);
      prevType = 'fence-open';
      continue;
    }

    // Setext headings: keep the underline attached to the text above.
    if (SETEXT_RE.test(raw) && prevType === 'paragraph' && out.length > 0 && out[out.length - 1] !== '') {
      out.push(raw.trim());
      prevType = 'paragraph';
      continue;
    }

    let info = classifyOutsideFence(raw, tableLines.has(i));
    if (info.type === 'hr' && raw.trim() === '---' && (prevType === 'paragraph' || prevType === 'def')) {
      // Could be a setext H2 underline; treat it as prose so it is not separated.
      info = { type: 'paragraph', text: '---' };
    }

    if (out.length > 0 && prevType !== 'blank' && prevType !== 'start' && needsBlankLine(prevType, info.type)) {
      if (out[out.length - 1] !== '') out.push('');
    }
    out.push(info.text);
    prevType = info.type;
  }

  // Trim blank lines at both ends.
  while (out.length && out[0].trim() === '') out.shift();
  while (out.length && out[out.length - 1].trim() === '') out.pop();
  return out.join('\n');
}

export interface DocumentStats {
  words: number;
  characters: number;
  lines: number;
  readingMinutes: number;
}

export function getDocumentStats(markdown: string): DocumentStats {
  const source = (markdown || '').replace(/^\uFEFF/, '');
  const body = source.replace(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '');
  const plain = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[#>*_~|]/g, ' ');
  const words = plain.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
  const lines = source.length === 0 ? 0 : source.split('\n').length;
  return {
    words,
    lines,
    characters: source.length,
    readingMinutes: words === 0 ? 0 : Math.max(1, Math.ceil(words / 220))
  };
}

export function getCursorPosition(text: string, position: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(text.length, position));
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < clamped; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lastNewline = i;
    }
  }
  return { line, column: clamped - lastNewline };
}

export function slugifyFileName(title: string, fallback = 'document'): string {
  const slug = (title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || fallback;
}
