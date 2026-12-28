import React, { useCallback, useRef } from 'react';
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Sigma,
  SquareCode,
  Strikethrough,
  Table,
  WandSparkles,
  type LucideIcon
} from 'lucide-react';
import {
  applyMarkdownAction,
  insertTab,
  removeTab,
  type EditorAction,
  type EditResult
} from '../services/editorActions';
import { getCursorPosition } from '../services/markdownTools';

interface EditorProps {
  value: string;
  onChange: (value: string) => void;
  onTidy: () => void;
  onCursorChange: (position: { line: number; column: number }) => void;
}

interface FormatButton {
  action: EditorAction;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
}

const FORMAT_GROUPS: FormatButton[][] = [
  [
    { action: 'h1', label: 'Heading 1', icon: Heading1 },
    { action: 'h2', label: 'Heading 2', icon: Heading2 },
    { action: 'h3', label: 'Heading 3', icon: Heading3 }
  ],
  [
    { action: 'bold', label: 'Bold', icon: Bold, shortcut: 'Ctrl+B' },
    { action: 'italic', label: 'Italic', icon: Italic, shortcut: 'Ctrl+I' },
    { action: 'strike', label: 'Strikethrough', icon: Strikethrough },
    { action: 'inlineCode', label: 'Inline code', icon: Code }
  ],
  [
    { action: 'bulletList', label: 'Bulleted list', icon: List },
    { action: 'orderedList', label: 'Numbered list', icon: ListOrdered },
    { action: 'taskList', label: 'Task list', icon: ListChecks },
    { action: 'quote', label: 'Blockquote', icon: Quote },
    { action: 'codeBlock', label: 'Code block', icon: SquareCode }
  ],
  [
    { action: 'link', label: 'Link', icon: Link, shortcut: 'Ctrl+K' },
    { action: 'table', label: 'Insert table', icon: Table },
    { action: 'mathBlock', label: 'Math block', icon: Sigma },
    { action: 'hr', label: 'Horizontal rule', icon: Minus }
  ]
];

const FORMAT_ARIA: Record<EditorAction, string> = {
  bold: 'Bold',
  italic: 'Italic',
  strike: 'Strikethrough',
  inlineCode: 'Inline code',
  h1: 'Heading 1',
  h2: 'Heading 2',
  h3: 'Heading 3',
  quote: 'Blockquote',
  codeBlock: 'Code block',
  bulletList: 'Bulleted list',
  orderedList: 'Numbered list',
  taskList: 'Task list',
  link: 'Link',
  table: 'Insert table',
  mathBlock: 'Math block',
  hr: 'Horizontal rule'
};

export const Editor: React.FC<EditorProps> = ({ value, onChange, onTidy, onCursorChange }) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const restoreFocus = useCallback((result: EditResult) => {
    onChange(result.value);
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
      onCursorChange(getCursorPosition(result.value, result.selectionStart));
    });
  }, [onChange, onCursorChange]);

  const runAction = useCallback((action: EditorAction) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const result = applyMarkdownAction(textarea.value, textarea.selectionStart, textarea.selectionEnd, action);
    restoreFocus(result);
  }, [restoreFocus]);

  const reportCursor = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    onCursorChange(getCursorPosition(textarea.value, textarea.selectionStart));
  }, [onCursorChange]);

  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const mod = event.ctrlKey || event.metaKey;

    if (mod && !event.altKey) {
      const key = event.key.toLowerCase();
      if (key === 'b' || key === 'i' || key === 'k') {
        event.preventDefault();
        const action: EditorAction = key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'link';
        const result = applyMarkdownAction(textarea.value, textarea.selectionStart, textarea.selectionEnd, action);
        restoreFocus(result);
        return;
      }
    }

    if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const result = event.shiftKey
        ? removeTab(textarea.value, textarea.selectionStart, textarea.selectionEnd)
        : insertTab(textarea.value, textarea.selectionStart, textarea.selectionEnd);
      restoreFocus(result);
    }
  }, [restoreFocus]);

  const handleButtonMouseDown = (event: React.MouseEvent) => {
    // Keep focus and selection in the textarea while clicking toolbar buttons.
    event.preventDefault();
  };

  return (
    <section className="editor-pane" aria-label="Markdown editor">
      <div className="format-bar" role="toolbar" aria-label="Markdown formatting">
        <div className="format-scroll">
          {FORMAT_GROUPS.map((group, groupIndex) => (
            <React.Fragment key={groupIndex}>
              {groupIndex > 0 && <span className="format-group-sep" aria-hidden="true" />}
              {group.map(({ action, label, icon: Icon, shortcut }) => (
                <button
                  key={action}
                  type="button"
                  className="fmt-btn"
                  onMouseDown={handleButtonMouseDown}
                  onClick={() => runAction(action)}
                  title={shortcut ? `${label} (${shortcut})` : label}
                  aria-label={FORMAT_ARIA[action]}
                >
                  <Icon size={16} aria-hidden="true" />
                </button>
              ))}
            </React.Fragment>
          ))}
          <span className="format-group-sep" aria-hidden="true" />
          <button
            type="button"
            className="fmt-btn fmt-btn-wide"
            onMouseDown={handleButtonMouseDown}
            onClick={onTidy}
            title="Tidy Markdown: normalize headings, list markers and spacing (code blocks are untouched)"
          >
            <WandSparkles size={15} aria-hidden="true" />
            <span>Tidy</span>
          </button>
        </div>
      </div>

      <div className="editor-surface">
        <textarea
          ref={textareaRef}
          id="markdown-editor"
          className="editor-textarea"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          onKeyUp={reportCursor}
          onClick={reportCursor}
          onSelect={reportCursor}
          placeholder="# Start writing&#10;&#10;Type Markdown here, drop a .md file anywhere, or pick a template from New."
          spellCheck
          autoCapitalize="off"
          autoCorrect="off"
          wrap="soft"
          aria-label="Markdown source"
        />
      </div>
    </section>
  );
};
