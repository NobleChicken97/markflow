/**
 * Pure textarea transforms behind the editor formatting toolbar.
 * Each function returns the next value plus the selection to restore.
 */

export type EditorAction =
  | 'bold'
  | 'italic'
  | 'strike'
  | 'inlineCode'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'quote'
  | 'codeBlock'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'
  | 'link'
  | 'table'
  | 'mathBlock'
  | 'hr';

export interface EditResult {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

const LIST_PREFIX_RE = /^([ \t]*)(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/;

function clampSelection(length: number, start: number, end: number): [number, number] {
  const a = Math.max(0, Math.min(length, Math.min(start, end)));
  const b = Math.max(0, Math.min(length, Math.max(start, end)));
  return [a, b];
}

function wrapInline(value: string, start: number, end: number, open: string, close: string): EditResult {
  const selected = value.slice(start, end);
  const before = value.slice(0, start);
  const after = value.slice(end);

  // Toggle off when the selection is already wrapped. For single-character
  // markers (*, `, ~) make sure we are not matching half of a double marker.
  const partOfDoubleMarker =
    open.length === 1 && ((before.endsWith(open + open) && !before.endsWith(open.repeat(3))) || after.startsWith(close + close));
  if (selected.length > 0 && before.endsWith(open) && after.startsWith(close) && !partOfDoubleMarker) {
    return {
      value: before.slice(0, -open.length) + selected + after.slice(close.length),
      selectionStart: start - open.length,
      selectionEnd: end - open.length
    };
  }

  if (selected.length === 0) {
    const inner = `${open}${close}`;
    return {
      value: before + inner + after,
      selectionStart: start + open.length,
      selectionEnd: start + open.length
    };
  }

  return {
    value: before + open + selected + close + after,
    selectionStart: start + open.length,
    selectionEnd: end + open.length
  };
}

function getLineRange(value: string, start: number, end: number, lineStart: number): { from: number; to: number; text: string } {
  let effectiveEnd = end;
  if (effectiveEnd > start && value[effectiveEnd - 1] === '\n') effectiveEnd -= 1;
  const lastLineStart = value.lastIndexOf('\n', Math.max(start, effectiveEnd - 1)) + 1;
  const lastLineEndIndex = value.indexOf('\n', lastLineStart);
  const lastLineEnd = lastLineEndIndex === -1 ? value.length : lastLineEndIndex;
  return { from: lineStart, to: lastLineEnd, text: value.slice(lineStart, lastLineEnd) };
}

type LineTransform = (lines: string[], selectedLineCount: number) => { lines: string[]; cursorOffset?: number };

function transformLines(value: string, start: number, end: number, transform: LineTransform): EditResult {
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const { from, to, text } = getLineRange(value, start, end, lineStart);
  const originalLines = text.split('\n');
  const result = transform(originalLines, originalLines.length);
  const nextBlock = result.lines.join('\n');
  const nextValue = value.slice(0, from) + nextBlock + value.slice(to);
  const cursorOffset = result.cursorOffset ?? 0;
  return {
    value: nextValue,
    selectionStart: from + cursorOffset,
    selectionEnd: from + cursorOffset + nextBlock.length - cursorOffset
  };
}

function prefixLines(lines: string[], prefixFor: (index: number, line: string) => string, skipEmpty = true): string[] {
  return lines.map((line, index) => {
    if (skipEmpty && line.trim() === '') return line;
    return prefixFor(index, line) + line;
  });
}

function stripPrefix(lines: string[], regex: RegExp): string[] {
  return lines.map((line) => line.replace(regex, ''));
}

function headingAction(value: string, start: number, end: number, level: number): EditResult {
  const hashes = '#'.repeat(level);
  return transformLines(value, start, end, (lines) => {
    const nonEmpty = lines.filter((line) => line.trim() !== '');
    const allHave = nonEmpty.length > 0 && nonEmpty.every((line) => new RegExp(`^ {0,3}${hashes} `).test(line));
    const cleaned = stripPrefix(lines, /^ {0,3}#{1,6} /);
    if (allHave) return { lines: cleaned };
    return { lines: prefixLines(cleaned, () => `${hashes} `) };
  });
}

function listAction(value: string, start: number, end: number, kind: 'bullet' | 'ordered' | 'task'): EditResult {
  const detect: Record<typeof kind, RegExp> = {
    bullet: /^[ \t]*[-*+] (?!\[[ xX]\])/,
    ordered: /^[ \t]*\d{1,9}[.)] /,
    task: /^[ \t]*[-*+] \[[ xX]\] /
  };
  const markerFor: Record<typeof kind, (index: number) => string> = {
    bullet: () => '- ',
    ordered: (index) => `${index + 1}. `,
    task: () => '- [ ] '
  };
  return transformLines(value, start, end, (lines) => {
    const nonEmpty = lines.filter((line) => line.trim() !== '');
    const allMatch = nonEmpty.length > 0 && nonEmpty.every((line) => detect[kind].test(line));
    const cleaned = lines.map((line) => line.replace(LIST_PREFIX_RE, '$1'));
    if (allMatch) return { lines: cleaned };
    let counter = 0;
    return {
      lines: cleaned.map((line, index) => {
        if (line.trim() === '') return line;
        const indentMatch = line.match(/^([ \t]*)/);
        const indent = indentMatch ? indentMatch[1] : '';
        const content = line.slice(indent.length);
        const marker = kind === 'ordered' ? markerFor.ordered(counter++) : markerFor[kind](index);
        return `${indent}${marker}${content}`;
      })
    };
  });
}

function quoteAction(value: string, start: number, end: number): EditResult {
  return transformLines(value, start, end, (lines) => {
    const nonEmpty = lines.filter((line) => line.trim() !== '');
    const allQuoted = nonEmpty.length > 0 && nonEmpty.every((line) => /^[ ]{0,3}>/.test(line));
    if (allQuoted) return { lines: lines.map((line) => line.replace(/^([ ]{0,3})> ?/, '$1')) };
    return { lines: lines.map((line) => (line.trim() === '' ? '>' : `> ${line}`)) };
  });
}

function insertBlock(value: string, start: number, end: number, block: string, selectFrom: number, selectTo: number): EditResult {
  const before = value.slice(0, start);
  const after = value.slice(end);
  const leading = before.length === 0 ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const trailing = after.length === 0 ? '' : after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
  const nextValue = before + leading + block + trailing + after;
  const base = before.length + leading.length;
  return { value: nextValue, selectionStart: base + selectFrom, selectionEnd: base + selectTo };
}

function codeBlockAction(value: string, start: number, end: number): EditResult {
  const selected = value.slice(start, end);
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const lineEndIndex = value.indexOf('\n', end);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
  const wholeLinesSelected = start === lineStart && (end === lineEnd || end === lineEnd + 1);
  const blockText = wholeLinesSelected ? value.slice(lineStart, lineEnd) : selected;

  // Toggle off an existing fenced block that exactly wraps the selection.
  const fenceMatch = blockText.match(/^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n\1[ \t]*$/);
  if (fenceMatch) {
    const inner = fenceMatch[2];
    const from = wholeLinesSelected ? lineStart : start;
    const to = wholeLinesSelected ? lineEnd : end;
    return {
      value: value.slice(0, from) + inner + value.slice(to),
      selectionStart: from,
      selectionEnd: from + inner.length
    };
  }

  const fence = selected.includes('```') ? '~~~~' : '```';
  if (!selected && start === end) {
    const block = `${fence}\n\n${fence}`;
    return insertBlock(value, start, end, block, fence.length + 1, fence.length + 1);
  }
  if (wholeLinesSelected) {
    const inner = `\n${blockText}\n`;
    const nextValue = value.slice(0, lineStart) + `${fence}${inner}${fence}` + value.slice(lineEnd);
    return {
      value: nextValue,
      selectionStart: lineStart + fence.length + 1,
      selectionEnd: lineStart + fence.length + 1 + blockText.length
    };
  }
  const block = `${fence}\n${selected}\n${fence}`;
  return insertBlock(value, start, end, block, fence.length + 1, fence.length + 1 + selected.length);
}

function mathBlockAction(value: string, start: number, end: number): EditResult {
  const selected = value.slice(start, end);
  const block = `$$\n${selected}\n$$`;
  if (!selected) {
    return insertBlock(value, start, end, block, 3, 3);
  }
  return insertBlock(value, start, end, block, 3, 3 + selected.length);
}

function linkAction(value: string, start: number, end: number): EditResult {
  const selected = value.slice(start, end);
  if (selected) {
    const before = value.slice(0, start);
    const after = value.slice(end);
    const insert = `[${selected}](url)`;
    const urlStart = start + selected.length + 3;
    return {
      value: before + insert + after,
      selectionStart: urlStart,
      selectionEnd: urlStart + 3
    };
  }
  const before = value.slice(0, start);
  const after = value.slice(end);
  const insert = '[link text](url)';
  return {
    value: before + insert + after,
    selectionStart: start + 1,
    selectionEnd: start + 1 + 'link text'.length
  };
}

const TABLE_TEMPLATE = `| Column 1 | Column 2 | Column 3 |
| --- | --- | --- |
| Cell | Cell | Cell |
| Cell | Cell | Cell |`;

export function applyMarkdownAction(value: string, selectionStart: number, selectionEnd: number, action: EditorAction): EditResult {
  const [start, end] = clampSelection(value.length, selectionStart, selectionEnd);
  switch (action) {
    case 'bold':
      return wrapInline(value, start, end, '**', '**');
    case 'italic':
      return wrapInline(value, start, end, '*', '*');
    case 'strike':
      return wrapInline(value, start, end, '~~', '~~');
    case 'inlineCode':
      return wrapInline(value, start, end, '`', '`');
    case 'h1':
      return headingAction(value, start, end, 1);
    case 'h2':
      return headingAction(value, start, end, 2);
    case 'h3':
      return headingAction(value, start, end, 3);
    case 'quote':
      return quoteAction(value, start, end);
    case 'codeBlock':
      return codeBlockAction(value, start, end);
    case 'bulletList':
      return listAction(value, start, end, 'bullet');
    case 'orderedList':
      return listAction(value, start, end, 'ordered');
    case 'taskList':
      return listAction(value, start, end, 'task');
    case 'link':
      return linkAction(value, start, end);
    case 'table':
      return insertBlock(value, start, end, TABLE_TEMPLATE, 2, 2 + 'Column 1'.length);
    case 'mathBlock':
      return mathBlockAction(value, start, end);
    case 'hr':
      return insertBlock(value, start, end, '---', 0, 3);
  }
}

/** Tab key: inserts two spaces, or indents every selected line. */
export function insertTab(value: string, selectionStart: number, selectionEnd: number): EditResult {
  const [start, end] = clampSelection(value.length, selectionStart, selectionEnd);
  const multiline = value.slice(start, end).includes('\n');
  if (!multiline) {
    return {
      value: `${value.slice(0, start)}  ${value.slice(end)}`,
      selectionStart: start + 2,
      selectionEnd: start + 2
    };
  }
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const lineEndIndex = value.indexOf('\n', end);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
  const block = value.slice(lineStart, lineEnd);
  const indented = block
    .split('\n')
    .map((line) => (line.length > 0 ? `  ${line}` : line))
    .join('\n');
  const delta = indented.length - block.length;
  return {
    value: value.slice(0, lineStart) + indented + value.slice(lineEnd),
    selectionStart: lineStart,
    selectionEnd: end + delta
  };
}

/** Shift+Tab: removes up to two leading spaces (or one tab) from selected lines. */
export function removeTab(value: string, selectionStart: number, selectionEnd: number): EditResult {
  const [start, end] = clampSelection(value.length, selectionStart, selectionEnd);
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const lineEndIndex = value.indexOf('\n', end);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
  const block = value.slice(lineStart, lineEnd);
  const dedented = block
    .split('\n')
    .map((line) => line.replace(/^(\t| {1,2})/, ''))
    .join('\n');
  const removedBeforeCaret = value.slice(lineStart, start).length - (block.slice(0, Math.max(0, start - lineStart)).replace(/^(\t| {1,2})/, '').length);
  const newStart = Math.max(lineStart, start - removedBeforeCaret);
  const newEnd = Math.max(newStart, end - (block.length - dedented.length));
  return {
    value: value.slice(0, lineStart) + dedented + value.slice(lineEnd),
    selectionStart: newStart,
    selectionEnd: newEnd
  };
}
