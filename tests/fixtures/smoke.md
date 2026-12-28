---
title: Smoke Test Document
author: MarkFlow Verify
---

# Smoke Test Document

MARKFLOW_SMOKE_SENTINEL

This fixture is opened by the Electron smoke test to verify launch-file loading, Markdown rendering, theme CSS and native PDF export.

## Feature check

| Feature | Expected |
| --- | --- |
| Tables | Wrapped and styled |
| Math | Rendered with KaTeX |
| Tasks | Checkbox list |

Inline math $E = mc^2$ and display math:

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

- [x] Launch file loaded into the editor
- [x] Preview rendered with the theme
- [ ] Future feature

```typescript
export function smoke(value: number): number {
  return value * 2;
}
```

::: tip Pagination
The paragraphs below deliberately spill onto a second page so page numbers can be verified in the exported PDF.
:::

## Filler section

1. First item for the pagination check.
2. Second item for the pagination check.
3. Third item for the pagination check.
4. Fourth item for the pagination check.
5. Fifth item for the pagination check.
6. Sixth item for the pagination check.
7. Seventh item for the pagination check.
8. Eighth item for the pagination check.
9. Ninth item for the pagination check.
10. Tenth item for the pagination check.
11. Eleventh item for the pagination check.
12. Twelfth item for the pagination check.
13. Thirteenth item for the pagination check.
14. Fourteenth item for the pagination check.
15. Fifteenth item for the pagination check.
16. Sixteenth item for the pagination check.
17. Seventeenth item for the pagination check.
18. Eighteenth item for the pagination check.
19. Nineteenth item for the pagination check.
20. Twentieth item for the pagination check.

> A blockquote for good measure. Print backgrounds must be preserved in the exported PDF.

## Final note

End of the smoke fixture.
