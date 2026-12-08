# 004 — Press feedback on three buttons

- **Status**: DONE
- **Commit**: a81a7a3
- **Severity**: MEDIUM
- **Category**: Physicality & origin
- **Estimated scope**: 1 file (src/styles.css), about 15 lines

## Problem

Every other pressable scales on `:active` (e.g. `.node:active { transform: scale(0.97); }`
with `transform 160ms var(--ease-out)` in its transition list). Three do not:

- `.node-more` (the chevron next to every chip, opens details) — transitions
  only `background-color 150ms ease, color 150ms ease`.
- `.add-plan` ("Add another plan") — transitions only `border-color 150ms ease, color 150ms ease`.
- `.result` (search results) — no transition and no `:active`.

On touch there is no hover, so the chevron gives no feedback until the sheet arrives.

## Target

```css
.node-more { transition: background-color 150ms ease, color 150ms ease, transform 160ms var(--ease-out); }
.node-more:active { transform: scale(0.97); }
.add-plan { transition: border-color 150ms ease, color 150ms ease, transform 160ms var(--ease-out); }
.add-plan:active { transform: scale(0.97); }
.result { transition: transform 160ms var(--ease-out); }
.result:active { transform: scale(0.98); }
```

(Results are wide rows: 0.98 keeps the press subtle, as `.overlap-card` does.)

## Steps

1. Extend each transition list as above (keep existing entries).
2. Add the three `:active` rules right after each block.

## Boundaries

- Ungated `:active` is fine (it is not hover). Do not add hover motion.

## Verification

- **Mechanical**: `npm run build` passes.
- **Feel check**: press and hold each control: it sinks slightly and returns on release.
- **Done when**: every button in the app has press feedback.
