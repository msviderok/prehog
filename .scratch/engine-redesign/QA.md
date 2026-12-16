# Engine redesign (spec 1) — manual QA

Date: 2026-12-16 · URL: `http://localhost:3000/personal?engine` · Spec: v5

## Automated re-check

| Gate | Result |
|---|---|
| `pnpm --filter @prehog/engine check` | pass |
| `pnpm --filter @prehog/engine build` | pass |
| `pnpm --filter @prehog/engine verify:ds` | pass |
| `node --test …` (45 tests) | pass |
| `vitest hall-publishing` (6 tests) | pass |
| `vp check` (v4 scoped, 37 files) | pass |
| `live.mjs` | runs, rc 0; see notes |

live.mjs notes (live vs mockup): section header width 317 vs 319 (2px, over the 1px tolerance), rail height 864 vs 862 at all widths, swatch 67.25 vs 67.75. Tooltip first 309 ms, next 54 ms. Autosave 1500 ms.

## Manual log

Scope: functional only (user call). Pixel sizes, animation timing, fonts and tooltip delays are skipped.

| # | Check | Result | Notes |
|---|---|---|---|
| 1 | Edit/Play: keys blocked in Edit, ring + WASD in Play, chrome click → Edit, `ddd` in search | pass | |

## Findings

_(none yet)_
