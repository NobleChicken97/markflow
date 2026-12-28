import type { TemplateDef } from '../types';

const SAMPLE = `---
title: MarkFlow Field Guide
author: Arpan Goyal
---

# MarkFlow Field Guide

A calm studio for turning **Markdown** into polished, print-ready PDFs. Write on the left, check the paper on the right, then export when it feels right.

[[toc]]

## Why MarkFlow

MarkFlow keeps the whole publishing loop in one window: *distraction-free editing*, live paginated preview, print themes, and one-click export. Everything works offline — no fonts or styles are fetched from the network.

> Good documents are not written in one pass. Draft, style, refine, export.

### What you can write

- **Rich text** with \`inline code\`, ==highlights==, H~2~O, x^2^, and :sparkles: emoji
- [x] Task lists that stay readable on paper
- [x] Footnotes for citations[^1]
- [x] Math with KaTeX: inline $E = mc^2$ and display equations
- [ ] Your next great idea

[^1]: Footnotes are collected automatically at the end of the document.

## Formatting showcase

| Element | Syntax | Result |
| --- | --- | --- |
| Bold | \`**text**\` | **text** |
| Italic | \`*text*\` | *text* |
| Strike | \`~~text~~\` | ~~text~~ |
| Highlight | \`==text==\` | ==text== |

### Math

Inline math sits naturally in a sentence, like $\\alpha^2 + \\beta^2 = \\gamma^2$, while important results get their own block:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
$$

### Code

\`\`\`typescript
type Theme = 'editorial' | 'modern' | 'academic';

export function describe(theme: Theme): string {
  return \`Exporting with the \${theme} theme\`;
}
\`\`\`

### Callouts

::: tip Pro tip
Press **Ctrl+Shift+E** to export a PDF on the desktop app, or **Ctrl+S** to save your Markdown.
:::

::: warning Keep it tidy
Use the **Tidy** button to normalize headings, lists and spacing without touching fenced code blocks.
:::

::: details See the raw Markdown features
This collapsible block can hide optional notes, appendices, or drafts until they are needed.
:::

## Checklist before export

1. Choose a **theme** that suits the document — Editorial, Modern, Academic, Resume, Developer or Elegant.
2. Pick a **page size** and margins in Settings.
3. Check the preview; what you see is what Chromium prints.
4. Export to PDF, or to standalone HTML for the web.

---

*Built with care by Arpan Goyal. Source on [GitHub](https://github.com/NobleChicken97/markflow).*
`;

const README = `---
title: Project Name
---

# Project Name

One clear sentence that explains what this project does and who it is for.

## Features

- Fast, offline-friendly core with zero required configuration
- Clean API with sensible defaults
- Thorough tests and readable error messages

## Getting started

\`\`\`bash
git clone https://github.com/NobleChicken97/project.git
cd project
npm install
npm run dev
\`\`\`

## Usage

\`\`\`typescript
import { createThing } from './thing';

const thing = createThing({ mode: 'fast' });
await thing.run();
\`\`\`

::: tip
Replace this template with the real details of your project. Keep the quick start copy-pasteable.
:::

## Configuration

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| \`mode\` | \`'fast' \\| 'safe'\` | \`'fast'\` | Trade speed for extra checks |
| \`retries\` | \`number\` | \`3\` | Retry attempts for failed requests |

## Contributing

1. Fork the repository and create a branch.
2. Make your change with a test that proves it works.
3. Open a pull request describing the problem and the fix.

## License

MIT
`;

const RESUME = `---
title: Your Name — Resume
---

# Your Name

Product-minded software engineer · Bengaluru, India · [you@example.com](mailto:you@example.com) · [github.com/yourhandle](https://github.com/yourhandle)

## Summary

Engineer with 4+ years of experience shipping web platforms end to end. Comfortable owning architecture, implementation, testing and release. Known for clear writing and calm, reliable delivery.

## Experience

### Senior Software Engineer — Acme Labs
*2023 — Present*

- Led the migration of the billing dashboard to a typed React and Node stack, cutting p95 load time by 42%.
- Introduced preview environments and visual checks, reducing release regressions by a third.
- Mentored three engineers and established a lightweight design review process.

### Software Engineer — Northwind Systems
*2020 — 2023*

- Built internal tooling used by 200+ operations staff, replacing three spreadsheets and a manual approval queue.
- Designed the public REST API and its OpenAPI contract; wrote the client SDK and integration guides.

## Projects

**MarkFlow** — A focused Markdown-to-PDF studio for Windows and the web, with live preview, themes and offline PDF export. [github.com/NobleChicken97/markflow](https://github.com/NobleChicken97/markflow)

## Skills

**Languages:** TypeScript, JavaScript, Python, SQL  
**Frontend:** React, Vite, CSS architecture, accessibility  
**Backend:** Node.js, PostgreSQL, REST, background jobs  
**Practices:** Testing, CI/CD, observability, technical writing

## Education

**B.Tech, Computer Science** — Your University · 2016 — 2020
`;

const MEETING = `---
title: Product Sync — Meeting Notes
---

# Product Sync — Meeting Notes

**Date:** 12 January 2026 · **Owner:** Arpan · **Attendees:** Design, Engineering, Support

## Agenda

1. Review launch readiness
2. Decide on the pricing page experiment
3. Assign follow-ups

## Decisions

- **Ship on Friday** if the export regression suite is green by Thursday 18:00.
- Keep the current free tier; revisit limits after four weeks of usage data.
- Move the pricing experiment to next sprint to protect launch focus.

## Discussion

> We should optimise for a calm launch: fewer moving parts, clear rollback steps, and fast support replies.

::: warning Open risk
PDF export on very wide tables still needs a manual check before we sign off. Owner: Arpan.
:::

## Action items

- [ ] Run the full export regression pass and post results — *Arpan, Thursday*
- [ ] Draft launch email and support macros — *Maya, Wednesday*
- [ ] Prepare a rollback checklist for the desktop release — *Dev, Wednesday*
- [ ] Update the help centre screenshots — *Sam, after release*

## Next meeting

Same time next week. Bring metrics from the first three days after launch.
`;

const PAPER = `---
title: On the Design of Local-First Document Tools
author: Your Name
---

# On the Design of Local-First Document Tools

**Author:** Your Name · **Institution:** Department of Computer Science · **Date:** January 2026

## Abstract

Local-first tools keep a user's data on their own machine while still offering the conveniences of modern software. This short paper examines how local-first principles change the design of document preparation tools, focusing on offline availability, deterministic export and user trust. We describe a reference implementation and report practical lessons from moving a browser-based Markdown editor to a packaged desktop application.

## 1. Introduction

Writers depend on tools that are available when inspiration strikes, not when the network cooperates. A local-first document tool treats the device as the source of truth and the network as an optional enhancement. This inversion of priorities has consequences for storage, export fidelity and privacy.

## 2. Design principles

1. **Ownership.** Documents remain readable without the application and synchronisation is optional.
2. **Determinism.** Exporting the same document twice yields the same result, independent of connectivity.
3. **Transparency.** Generated files are inspectable and formats are standard.

## 3. Implementation

The reference tool pairs a reactive editor with a pluggable Markdown pipeline. Rendering happens entirely on the client, and PDF generation uses the platform's Chromium engine with print stylesheets.

$$
\\mathrm{quality}(d, t) = \\frac{1}{n} \\sum_{i=1}^{n} \\mathbb{1}[\\mathrm{defect}_i(d) = 0]
$$

### 3.1 Assets

Bundling fonts and syntax styles inside the application removes a class of flaky exports. External links remain available but are never required for a correct preview.

## 4. Results

In our walkthrough, documents render identically with the network disabled. Export latency is dominated by Chromium startup, typically below 400 ms for a five-page brief.

| Capability | Browser only | Desktop shell |
| --- | --- | --- |
| Offline export | Partial | Full |
| Native file access | Limited | Full |
| File associations | No | Yes |

## 5. Conclusion

Local-first design is as much a product decision as a technical one. By keeping rendering and export on the device, document tools become faster, more predictable and easier to trust.

## References

[^1]: A. Writer and B. Author, *Local-first software: you own your data, in spite of the cloud*, 2019.
`;

const LETTER = `---
title: Cover Letter
---

# Cover Letter

*12 January 2026*

Dear Hiring Team,

I am writing to apply for the Senior Software Engineer role at Acme Labs. I have spent the last four years building reliable web tools where careful engineering and clear writing matter every day.

At Northwind Systems I built internal tooling used daily by more than two hundred people. That work taught me to care about the small details — loading states, keyboard flows, and exports that never fail — as much as the architecture behind them.

I am drawn to Acme because you treat developer experience as a product. I would love to bring the same care to your platform.

Thank you for your time and consideration.

Sincerely,

**Your Name**  
Bengaluru, India · [you@example.com](mailto:you@example.com)
`;

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'blank',
    name: 'Blank document',
    description: 'Start with an empty page.',
    content: ''
  },
  {
    id: 'sample',
    name: 'Sample field guide',
    description: 'A tour of every Markdown feature and print theme.',
    theme: 'editorial',
    content: SAMPLE
  },
  {
    id: 'meeting',
    name: 'Meeting notes',
    description: 'Agenda, decisions, action items and owners.',
    theme: 'modern',
    content: MEETING
  },
  {
    id: 'resume',
    name: 'Resume / CV',
    description: 'Compact, letter-spaced layout for job applications.',
    theme: 'resume',
    content: RESUME
  },
  {
    id: 'readme',
    name: 'Project README',
    description: 'Overview, quick start, options table and contributing.',
    theme: 'developer',
    content: README
  },
  {
    id: 'paper',
    name: 'Research paper',
    description: 'Abstract, numbered sections, equation and references.',
    theme: 'academic',
    content: PAPER
  },
  {
    id: 'letter',
    name: 'Cover letter',
    description: 'An elegant one-page letter with a classic serif.',
    theme: 'elegant',
    content: LETTER
  }
];

export const SAMPLE_TEMPLATE = TEMPLATES.find((template) => template.id === 'sample')!;

export function getTemplate(id: string): TemplateDef | undefined {
  return TEMPLATES.find((template) => template.id === id);
}
