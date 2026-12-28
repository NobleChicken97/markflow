import { describe, expect, it } from 'vitest';
import {
  autoFormatMarkdown,
  getCursorPosition,
  getDocumentStats,
  slugifyFileName
} from '../services/markdownTools';

describe('autoFormatMarkdown', () => {
  it('normalizes headings, bullets, ordered markers and blank-line runs', () => {
    const input = '#   Title\n\n\n\nSome intro text.\n\n* one\n+ two\n1) first\n2) second';
    expect(autoFormatMarkdown(input)).toBe('# Title\n\nSome intro text.\n\n- one\n- two\n1. first\n2. second');
  });

  it('never touches fenced code blocks (including blank lines and trailing spaces)', () => {
    const code = '```ts\nconst x = 1;   \n\n\n\n#   not a heading\n* not a list\n```';
    const input = `#   Doc\n${code}\nText after.`;
    const out = autoFormatMarkdown(input);
    expect(out).toContain(code);
    expect(out.startsWith('# Doc\n\n```ts')).toBe(true);
    expect(out.endsWith('```\n\nText after.')).toBe(true);
  });

  it('keeps list items adjacent and adds breathing room around blocks', () => {
    expect(autoFormatMarkdown('- one\n- two\n- three')).toBe('- one\n- two\n- three');
    expect(autoFormatMarkdown('Intro\n- one\n- two')).toBe('Intro\n\n- one\n- two');
    expect(autoFormatMarkdown('- one\nAfter')).toBe('- one\n\nAfter');
    expect(autoFormatMarkdown('## Head\nText')).toBe('## Head\n\nText');
  });

  it('preserves task list markers while normalizing bullets', () => {
    expect(autoFormatMarkdown('* [ ] Todo\n* [x] Done')).toBe('- [ ] Todo\n- [x] Done');
  });

  it('preserves YAML front matter verbatim', () => {
    const input = "---\ntitle: 'My Doc'\ntags: [a, b]\n---\n#   H\n* item";
    expect(autoFormatMarkdown(input)).toBe("---\ntitle: 'My Doc'\ntags: [a, b]\n---\n\n# H\n\n- item");
  });

  it('keeps table rows together and separates surrounding prose', () => {
    const input = 'Before\n| A | B |\n|---|---|\n| 1 | 2 |\nAfter table';
    expect(autoFormatMarkdown(input)).toBe('Before\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\nAfter table');
  });

  it('handles containers and definition-like colon lines without breaking them', () => {
    const input = 'Intro\n::: tip Title\nBody\n:::\nAfter';
    expect(autoFormatMarkdown(input)).toBe('Intro\n\n::: tip Title\nBody\n\n:::\n\nAfter');
    expect(autoFormatMarkdown('Term\n: definition')).toBe('Term\n: definition');
  });

  it('keeps setext headings intact', () => {
    expect(autoFormatMarkdown('Title\n=====\nBody')).toBe('Title\n=====\nBody');
    expect(autoFormatMarkdown('Subtitle\n---\nBody')).toBe('Subtitle\n---\nBody');
  });

  it('preserves intentional hard line breaks (two trailing spaces)', () => {
    expect(autoFormatMarkdown('line one  \nline two')).toBe('line one  \nline two');
  });

  it('normalizes CRLF and is idempotent', () => {
    const input = '#  Hi\r\n\r\nText\r\n\r\n\r\n-  a\r\n-  b\r\n';
    const once = autoFormatMarkdown(input);
    expect(once).toBe('# Hi\n\nText\n\n- a\n- b');
    expect(autoFormatMarkdown(once)).toBe(once);
  });

  it('handles empty input', () => {
    expect(autoFormatMarkdown('')).toBe('');
    expect(autoFormatMarkdown('   \n\n  ')).toBe('');
  });
});

describe('getDocumentStats', () => {
  it('counts words, characters and lines while ignoring markdown decoration', () => {
    const stats = getDocumentStats('# Hello world\n\nThis is **bold** text.');
    expect(stats.words).toBe(6);
    expect(stats.lines).toBe(3);
    expect(stats.characters).toBe('# Hello world\n\nThis is **bold** text.'.length);
    expect(stats.readingMinutes).toBe(1);
  });

  it('ignores front matter and empty documents', () => {
    const stats = getDocumentStats('---\ntitle: Secret Title\n---\n\nOne two three');
    expect(stats.words).toBe(3);
    expect(getDocumentStats('')).toEqual({ words: 0, characters: 0, lines: 0, readingMinutes: 0 });
  });
});

describe('cursor and filename helpers', () => {
  it('converts a selection offset to a 1-based line and column', () => {
    expect(getCursorPosition('abc\ndef', 0)).toEqual({ line: 1, column: 1 });
    expect(getCursorPosition('abc\ndef', 4)).toEqual({ line: 2, column: 1 });
    expect(getCursorPosition('abc\ndef', 6)).toEqual({ line: 2, column: 3 });
    expect(getCursorPosition('abc', 999)).toEqual({ line: 1, column: 4 });
  });

  it('slugifies titles into safe filenames', () => {
    expect(slugifyFileName('Project Atlas — Launch Brief!')).toBe('project-atlas-launch-brief');
    expect(slugifyFileName('Café Déjà Vu')).toBe('cafe-deja-vu');
    expect(slugifyFileName('', 'document')).toBe('document');
    expect(slugifyFileName('***')).toBe('document');
  });
});
