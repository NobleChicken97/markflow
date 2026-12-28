# MarkFlow

**A focused Markdown → PDF studio for Windows and the web.** Write in Markdown on the left, see the exact printed page on the right, tune the theme, and export a polished PDF without leaving your desk.

- **Web app:** https://markflow.noblechicken.me
- **Windows downloads:** see [Releases](https://github.com/NobleChicken97/markflow/releases) for the installer and portable `.exe`.
- **Repository:** https://github.com/NobleChicken97/markflow

## Highlights

- **Native Windows desktop app** (Electron) with a custom title bar, native menus and Windows controls.
- **Real PDF export** using Chromium's print engine in a hidden window — saves straight to a `.pdf` file, offline and without a print dialog.
- **WYSIWYG paper preview** with fit-to-window and manual zoom, live theme switching and accurate page margins.
- **Six print themes:** Editorial, Modern, Academic, Resume, Developer and Elegant.
- **PDF layout controls:** A4 / US Letter / US Legal, per-side margins, body text size, line height, and optional title + page-number footer.
- **Rich Markdown support:** tables, task lists, footnotes, math (KaTeX), highlighted text, sub/superscript, emoji, definition lists, abbreviations, table of contents, callout containers, collapsible details and syntax-highlighted code.
- **Editing tools:** formatting toolbar, keyboard shortcuts, a safe "Tidy" formatter, word/character/line/reading-time statistics and cursor position.
- **Document workflow:** templates, open/save/save as, recent files, drag-and-drop, autosaved drafts and standalone HTML export.
- **AI assistant (bring your own Gemini API key):** improve writing with quick prompts or custom instructions, preview the result before applying, undo AI edits, and generate print-safe CSS overrides for the current theme.
- **Private and offline-friendly:** all fonts and preview assets are bundled locally; drafts and preferences stay on your device.

## Using the Windows app

1. Download either artifact from [Releases](https://github.com/NobleChicken97/markflow/releases):
   - `MarkFlow-Setup-1.1.0.exe` — installer with Start Menu and desktop shortcuts and `.md` / `.markdown` file association (per-user install, no admin prompt required for the default location).
   - `MarkFlow-1.1.0-Portable.exe` — single-file portable app; runs without installing.
2. Write Markdown or open a file (`Ctrl+O`), drop a `.md` file anywhere on the window, or start from **New** → template.
3. Choose a theme in the preview bar and fine-tune page size, margins, font size and page numbers in **Settings**.
4. Click **Export PDF** (`Ctrl+Shift+E` or `Ctrl+P`) and pick where to save.

After installing with the setup executable, press the **Windows key** and type **MarkFlow** to launch it from Start Menu search. The installer also adds a desktop shortcut and registers `.md` / `.markdown` files with MarkFlow.

The **portable** executable runs without installing anything, so it does not create a Start Menu entry — use the setup installer if you want MarkFlow to appear in Start Menu search.

The build is currently **unsigned**, so Windows SmartScreen may show a "Windows protected your PC" prompt on first launch. Choose *More info → Run anyway*. Signed builds can be produced by configuring a code-signing certificate with `electron-builder`.

### Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| New document | `Ctrl+N` |
| Open file | `Ctrl+O` |
| Save | `Ctrl+S` |
| Save as | `Ctrl+Shift+S` |
| Export PDF | `Ctrl+Shift+E` or `Ctrl+P` |
| Settings | `Ctrl+,` |
| Bold / Italic / Link (in editor) | `Ctrl+B` / `Ctrl+I` / `Ctrl+K` |
| Indent / outdent selected lines | `Tab` / `Shift+Tab` |
| Close side panel | `Esc` |

## Using the web app

Open https://markflow.noblechicken.me. The web edition has the same editor, themes, templates, settings and AI assistant. Because browsers cannot silently write `.pdf` files, **Export PDF** opens a clean print window — choose **Save as PDF** in the print dialog. Saving Markdown downloads a copy, and recent-file tracking is desktop-only.

## Markdown support

| Feature | Syntax |
| --- | --- |
| Headings, lists, tables, code fences, blockquotes | Standard GitHub-flavored Markdown |
| Task lists | `- [ ] Todo` / `- [x] Done` |
| Footnotes | `Text[^1]` + `[^1]: Note` |
| Math (KaTeX) | `$E = mc^2$` inline, `$$ … $$` display |
| Highlight | `==text==` |
| Sub / superscript | `H~2~O`, `x^2^` |
| Emoji | `:sparkles:` |
| Table of contents | `[[toc]]` |
| Callouts | `::: tip Title`, also `info`, `warning`, `danger`, `note`, `success` |
| Collapsible section | `::: details Title` |
| Definition lists | `Term` followed by `: definition` |
| Abbreviations | `*[HTML]: HyperText Markup Language` |
| YAML front matter | `title`, `author` (used for document title and suggested file name) |

## Development

Requirements: Node.js 20+ and npm 10+ (developed on Node 26 and npm 11).

```bash
npm install
npm run dev          # Vite dev server at http://localhost:3000
npm run build        # production web build into dist/
npm run preview      # serve the production web build
npm run typecheck    # strict TypeScript check
npm test             # Vitest unit tests
```

### Desktop development and packaging

```bash
npm run desktop          # build the renderer and launch Electron
npm run desktop:smoke    # build + end-to-end Electron smoke test (PDF export, IPC, launch file)
npm run dist:win         # build the Windows installer and portable .exe into release/
```

`release/` is git-ignored and holds the generated artifacts:

- `release/MarkFlow-Setup-<version>.exe` — NSIS installer
- `release/MarkFlow-<version>-Portable.exe` — portable executable
- `release/win-unpacked/` — unpacked app for quick testing

Regenerate the icon assets (`build/icon.png`, `build/icon.ico`) with:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/make-icon.ps1
```

## Project structure

```text
electron/            Electron main process, preload bridge and PDF pipeline (CommonJS)
components/          React UI: Toolbar, Editor, Preview, AIPanel, SettingsPanel, PrintView
services/            Themes, Markdown pipeline, editor actions, templates, storage, AI, export, desktop
tests/               Vitest unit tests and Electron smoke fixture
scripts/             Icon generator and maintenance scripts
build/               App icon resources used by electron-builder
electron-builder.yml Windows packaging configuration (NSIS + portable, file associations)
vercel.json          Vercel build configuration (outputs dist/)
```

## How PDF export works

Rendering and export are entirely local:

1. The preview renders sanitized Markdown HTML with the selected theme CSS.
2. On export, the renderer sends the document HTML, theme CSS and layout options to the main process.
3. The main process opens a hidden window pointed at the same bundled app in `?print=1` mode, waits for fonts and images, then calls `webContents.printToPDF()` with the chosen page size, margins, backgrounds and footer template.
4. The PDF is written directly to the path chosen in the native save dialog.

In the browser, the same HTML and CSS are written into a clean print window with `@page` margins, and the browser's own print dialog creates the PDF.

## Privacy and security

- **Local-first:** drafts, preferences and the optional Gemini API key are stored in `localStorage` on your device. Nothing is uploaded by MarkFlow itself.
- **AI is opt-in:** the assistant only works after you paste your own Google Gemini API key in Settings. AI requests go directly to Google's Gemini API (through the Electron main process on desktop) and are not proxied by this project.
- **Sanitized rendering:** raw HTML in Markdown is sanitized with DOMPurify; scripts, event handlers, iframes, forms and inline styles from untrusted HTML are blocked. KaTeX math output is preserved through separate trusted placeholders.
- **Electron hardening:** `contextIsolation` and renderer sandboxing are enabled, Node integration is disabled, navigation and new windows are denied, external links open in the default browser, and the preload exposes a small validated IPC bridge.
- **Content Security Policy** restricts scripts, styles, fonts, images and network connections in the renderer.
- **Unsigned binaries:** code signing is not configured in this repository; verify checksums if you redistribute builds.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).

## Author

- **Author:** Arpan Goyal
- **LinkedIn:** [linkedin.com/in/arpangoyal97](https://www.linkedin.com/in/arpangoyal97/)
- **GitHub:** [github.com/NobleChicken97](https://github.com/NobleChicken97)
- **Email:** [arpangoyal2005@Gmail.com](mailto:arpangoyal2005@gmail.com)
