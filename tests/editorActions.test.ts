import { describe, expect, it } from 'vitest';
import { applyMarkdownAction, insertTab, removeTab } from '../services/editorActions';

describe('inline formatting', () => {
  it('inserts bold markers with the cursor in the middle when nothing is selected', () => {
    const result = applyMarkdownAction('Hello', 5, 5, 'bold');
    expect(result.value).toBe('Hello****');
    expect(result.value.slice(result.selectionStart, result.selectionEnd)).toBe('');
    expect(result.selectionStart).toBe(7);
  });

  it('wraps the selection and toggles it off on a second application', () => {
    const wrapped = applyMarkdownAction('Hello world', 6, 11, 'bold');
    expect(wrapped.value).toBe('Hello **world**');
    expect(wrapped.value.slice(wrapped.selectionStart, wrapped.selectionEnd)).toBe('world');

    const unwrapped = applyMarkdownAction(wrapped.value, wrapped.selectionStart, wrapped.selectionEnd, 'bold');
    expect(unwrapped.value).toBe('Hello world');
    expect(unwrapped.value.slice(unwrapped.selectionStart, unwrapped.selectionEnd)).toBe('world');
  });

  it('wraps italic, strike and inline code', () => {
    expect(applyMarkdownAction('word', 0, 4, 'italic').value).toBe('*word*');
    expect(applyMarkdownAction('word', 0, 4, 'strike').value).toBe('~~word~~');
    expect(applyMarkdownAction('word', 0, 4, 'inlineCode').value).toBe('`word`');
  });

  it('does not mistake bold markers for italic markers when toggling italic', () => {
    const result = applyMarkdownAction('**word**', 2, 6, 'italic');
    expect(result.value).toBe('***word***');
  });

  it('creates a markdown link and selects the url', () => {
    const selected = applyMarkdownAction('MarkFlow site', 9, 13, 'link');
    expect(selected.value).toBe('MarkFlow [site](url)');
    expect(selected.value.slice(selected.selectionStart, selected.selectionEnd)).toBe('url');

    const empty = applyMarkdownAction('', 0, 0, 'link');
    expect(empty.value).toBe('[link text](url)');
    expect(empty.value.slice(empty.selectionStart, empty.selectionEnd)).toBe('link text');
  });
});

describe('heading and list actions', () => {
  it('applies and toggles heading levels across a selected line', () => {
    const h2 = applyMarkdownAction('Title', 0, 5, 'h2');
    expect(h2.value).toBe('## Title');
    const back = applyMarkdownAction(h2.value, 0, h2.value.length, 'h2');
    expect(back.value).toBe('Title');
    const switched = applyMarkdownAction(h2.value, 0, h2.value.length, 'h3');
    expect(switched.value).toBe('### Title');
  });

  it('formats each selected line as bullets and toggles them off', () => {
    const value = 'one\ntwo\nthree';
    const listed = applyMarkdownAction(value, 0, value.length, 'bulletList');
    expect(listed.value).toBe('- one\n- two\n- three');
    const cleared = applyMarkdownAction(listed.value, 0, listed.value.length, 'bulletList');
    expect(cleared.value).toBe('one\ntwo\nthree');
  });

  it('numbers ordered lists sequentially and converts between list kinds', () => {
    const value = 'alpha\nbeta\ngamma';
    const ordered = applyMarkdownAction(value, 0, value.length, 'orderedList');
    expect(ordered.value).toBe('1. alpha\n2. beta\n3. gamma');

    const tasks = applyMarkdownAction(ordered.value, 0, ordered.value.length, 'taskList');
    expect(tasks.value).toBe('- [ ] alpha\n- [ ] beta\n- [ ] gamma');

    const bullets = applyMarkdownAction(tasks.value, 0, tasks.value.length, 'bulletList');
    expect(bullets.value).toBe('- alpha\n- beta\n- gamma');
  });

  it('preserves nested indentation when building lists', () => {
    const value = 'parent\n    child';
    const listed = applyMarkdownAction(value, 0, value.length, 'bulletList');
    expect(listed.value).toBe('- parent\n    - child');
  });

  it('prefixes blockquotes and toggles them off', () => {
    const quoted = applyMarkdownAction('first\nsecond', 0, 12, 'quote');
    expect(quoted.value).toBe('> first\n> second');
    const plain = applyMarkdownAction(quoted.value, 0, quoted.value.length, 'quote');
    expect(plain.value).toBe('first\nsecond');
  });
});

describe('block insertions', () => {
  it('wraps the selection in a fenced code block and toggles back', () => {
    const wrapped = applyMarkdownAction('const a = 1;', 0, 12, 'codeBlock');
    expect(wrapped.value).toContain('```\nconst a = 1;\n```');
    expect(wrapped.value.slice(wrapped.selectionStart, wrapped.selectionEnd)).toBe('const a = 1;');

    const lines = '```\nconst a = 1;\n```';
    const unwrapped = applyMarkdownAction(lines, 0, lines.length, 'codeBlock');
    expect(unwrapped.value).toBe('const a = 1;');
  });

  it('inserts an empty code block with the cursor inside', () => {
    const result = applyMarkdownAction('', 0, 0, 'codeBlock');
    expect(result.value).toBe('```\n\n```');
    expect(result.selectionStart).toBe(4);
    expect(result.selectionEnd).toBe(4);
  });

  it('inserts tables and math blocks surrounded by blank lines', () => {
    const table = applyMarkdownAction('Intro\n\nOutro', 5, 5, 'table');
    expect(table.value.startsWith('Intro\n\n| Column 1 | Column 2 | Column 3 |')).toBe(true);
    expect(table.value).toContain('\n\nOutro');
    expect(table.value.slice(table.selectionStart, table.selectionEnd)).toBe('Column 1');

    const math = applyMarkdownAction('E = mc^2', 0, 8, 'mathBlock');
    expect(math.value).toBe('$$\nE = mc^2\n$$');
    expect(math.value.slice(math.selectionStart, math.selectionEnd)).toBe('E = mc^2');
  });

  it('inserts a horizontal rule as its own block', () => {
    const result = applyMarkdownAction('Above\nBelow', 6, 6, 'hr');
    expect(result.value).toBe('Above\n\n---\n\nBelow');
  });
});

describe('tab handling', () => {
  it('inserts two spaces at the cursor', () => {
    const result = insertTab('abc', 1, 1);
    expect(result.value).toBe('a  bc');
    expect(result.selectionStart).toBe(3);
  });

  it('indents and dedents every selected line', () => {
    const indented = insertTab('a\nb\nc', 0, 5);
    expect(indented.value).toBe('  a\n  b\n  c');
    expect(indented.selectionStart).toBe(0);
    expect(indented.selectionEnd).toBe(indented.value.length);

    const dedented = removeTab(indented.value, 0, indented.value.length);
    expect(dedented.value).toBe('a\nb\nc');
  });
});
