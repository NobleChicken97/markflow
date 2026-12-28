# Changelog

All notable changes to MarkFlow are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-28

### Added

- Native Windows desktop app built with Electron: custom title bar with native window controls, native menus, launch-file handling and `.md` / `.markdown` file association.
- Real PDF export in the desktop app using Chromium `printToPDF` in a hidden print window — exports finish directly to a chosen file, with no print dialog and no network access required.
- Windows packaging via `electron-builder`: per-user NSIS installer (`MarkFlow-Setup-1.1.0.exe`) and portable executable (`MarkFlow-1.1.0-Portable.exe`), with a custom app icon.
- Document themes: Editorial, Modern, Academic, Resume, Developer and Elegant, all previewed live in the paper view.
- PDF layout controls: A4 / US Letter / US Legal page sizes, per-side margins with presets, body text size, line height, and optional title + “Page X of Y” footer.
- Template gallery: Blank, Sample Field Guide, Meeting Notes, Resume / CV, Project README, Research Paper and Cover Letter.
- Editor formatting toolbar for headings, bold, italic, strikethrough, inline code, lists, task lists, quotes, code blocks, links, tables, math blocks and horizontal rules, plus keyboard shortcuts.
- New editor experience: “Tidy” Markdown formatter, word / character / line / reading-time statistics, cursor position, autosave draft and unsaved-change indicator.
- Native file workflow: open, save, save as, recent files list, drag-and-drop to open and export to standalone HTML.
- Rebuilt AI assistant drawer using a user-supplied Google Gemini API key: quick rewrite prompts, editable instructions, result preview with apply / discard, undoable AI edits and AI-generated theme CSS. Desktop requests run through the Electron main process.
- Settings drawer covering themes, PDF layout, AI key management, custom style removal, keyboard shortcuts and reset-to-defaults.
- Standalone HTML export and browser print-window fallback for the web edition.
- Test suite: Vitest unit tests for formatting, editor actions, Markdown sanitization, theme CSS and storage, plus an end-to-end Electron smoke test that validates launch-file loading, preload IPC file round-trip and PDF generation.
- Added `LICENSE` (MIT), this changelog and a rewritten README.

### Changed

- Redesigned the interface as a warm charcoal studio with an ochre accent, a WYSIWYG page preview with fit-to-window zoom controls, a resizable split pane, responsive side drawers and accessible focus states.
- Replaced all icon glyphs with `lucide-react` icons and removed the garbled emoji characters from the UI.
- Removed remote font, KaTeX and highlight.js CDN dependencies; all preview assets are now bundled for offline use, using local system fonts.
- Reworked the auto-format logic so it no longer inserts blank lines between list items or alters fenced code blocks, front matter, tables or setext headings.
- Reorganized source into small services (`themes`, `markdownTools`, `editorActions`, `templates`, `storage`, `aiService`, `export`, `desktop`) with strict TypeScript.
- Web build output is now path-relative (`base: './'`) so the same bundle runs on Vercel and from `file://` inside Electron.
- Updated project metadata, scripts and version to `1.1.0`.

### Fixed

- Fixed XSS exposure from raw HTML and untrusted Markdown by sanitizing rendered HTML with DOMPurify.
- Fixed KaTeX inline math rendering: DOMPurify was stripping KaTeX layout styles, causing superscripts and fractions to misalign. KaTeX output is now restored through trusted placeholders while raw HTML styles remain blocked.
- Fixed AI-generated CSS injection risks by stripping `</style`, `<...>` tags, `@import`, `url(...)` and `javascript:` patterns before applying custom CSS.
- Fixed the `overflow-wrap` rule that interfered with KaTeX min-content layout.
- Fixed front-matter theme values overriding the user's manual theme selection.
- Fixed the mobile top bar overflowing at narrow widths and the mobile split-pane width bug.
- Fixed the AI panel being unreachable dead code; it is now wired into the toolbar and settings.
- Fixed AI request handling in the desktop app by routing Gemini requests through the main process instead of a `file://` renderer request.

### Security

- Enabled Electron `contextIsolation`, renderer sandboxing, disabled Node integration in renderers, denied unexpected navigation and new windows, opened external links through the OS browser, and added an allow-listed print/export bridge.
- Restricted the preview and main window with a Content Security Policy and limited IPC inputs to validated values.
- API keys are never committed or baked into the bundle; the AI key is stored locally on the device and only sent to Google's Gemini API when the user makes a request.

[1.1.0]: https://github.com/NobleChicken97/markflow/releases/tag/v1.1.0
