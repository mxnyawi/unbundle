# 002 — Remove the idle pulse

- **Status**: DONE
- **Commit**: a81a7a3
- **Severity**: MEDIUM
- **Category**: Purpose & frequency
- **Estimated scope**: 1 file (src/styles.css), delete about 15 lines

## Problem

```css
/* src/styles.css:163-175 — current */
.hint[data-idle="true"] .hint-dot {
  animation: hint-pulse 2.4s ease-in-out infinite;
}
@keyframes hint-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
```

The dot beside "Tap what you pay for." loops forever on the first screen
every visitor sees. It answers no tap and explains no change. The PRD and
CLAUDE.md: "Motion answers a tap or explains a change, never decorates."
The empty state is meant to be one line of text, and the graph at rest.

## Target

A still dot. Delete the rule and the keyframes. Keep `.hint-dot` and the
`data-idle` attribute (harmless, and the e2e tests do not depend on it).

## Steps

1. Delete `.hint[data-idle="true"] .hint-dot { … }` and `@keyframes hint-pulse { … }`.

## Boundaries

- Do NOT change markup in src/App.tsx or index.html.

## Verification

- **Mechanical**: `grep -n "hint-pulse\|infinite" src/styles.css` finds nothing; `npm run build` passes.
- **Feel check**: load / with nothing selected; nothing moves until you tap.
- **Done when**: the app has no infinite animation.
