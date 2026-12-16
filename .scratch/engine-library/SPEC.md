---
id: engine-library
version: v1
domain: ui
owner-design: codex/gpt-6.3-astra
implementer: codex/gpt-6.2-sol
substantial: true
title: Desktop engine library B
status: locked
platform: web
mockup: .scratch/engine-library/mockup.html
approved-at: 2026-12-15
---
# Desktop library B
## Scope
### Goal
Use a continuous virtual grid and maximize preview space with a resizable dock.
### In scope
- Desktop engine library, Floor library, marketplace results and upload choices, host resize, tests.
### Out of scope
- Mobile design, gameplay changes, credits and tile editing.
### Read first
Both DESIGN.md files, mockup.template.html, .scratch/engine-motion/live.mjs for the real hall fixture.
## Ownership
| Agent | May edit | Read only |
|---|---|---|
| implementer | `engine/src/**`, `src/components/game-ui/EngineToggle.tsx`, `src/components/game-ui/engine-frame.css`, `engine-bridge/**`, `.scratch/engine-library/live.mjs`, `docs/engine-v1.md` | `scripts/itch/**` |
## Interfaces
None — no interface change.
## Constraints
- MUST keep existing filters, favorites, tags, source, import, floor previews and keyboard actions. Keep existing header and footer, skip demo toolbar. Use native scroll with virtual window of visible rows plus one overscan row on each side. Retain real marketplace actions and covers. No invented endless data. Use existing full feed and catalog. No mobile-specific work. Preserve reveal B and reduced motion. Persist settled nonzero width locally. Use existing layout camera resize, no remount. Update docs.
- MUST NOT modify game rendering, use pagination, or add dependencies.
### Forbidden patterns
```bash
! grep -En 'pageSize|Next page|Previous page|setPage' engine/src/library.tsx
! grep -E 'scale[X-Y]?\(' src/components/game-ui/EngineToggle.tsx
```
## Gates
```bash
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine verify:ds
pnpm --filter @prehog/engine build
pnpm verify:ds
node .scratch/engine-library/live.mjs
```
### Manual checklist
1. Use Chrome port 3000 real hall fixture as prior live.mjs. Report mockup/live measurements at 1440x940 default and compact/expanded, account for existing controls. Zero new console errors.
2. Exercise keyboard past index 60, last item via scroll, search reset, focus, no matches, favorites, market scroll, grid anchoring on resize. Ensure no whole catalog DOM.
3. Check snap, continuous drag across iframe, close/reopen persistence, max on window resize, keyboard and double click. Keep scene identity and reachable footer.
## Tests
```js
test('virtual window',()=>{ /* bound mounted rows and assert keyboard crosses previous page */ })
test('snap',()=>{ /* threshold 199 closes, 200 compact, max clamp and remembered width */ })
```
Implement executable assertions for these and pure geometry calculations.
## Stop Conditions
- Ask on visual ambiguity. Copy mechanical gaps from mockup and report assumptions.
## UI Addendum
### Grill Summary
B uses 46 percent of available browser content height for complete rows, rest preview.
### Approval
Approved-at: 2026-12-15
> b
### Mockup
Path: `.scratch/engine-library/mockup.html`
Chosen variant: B
### CSS (verbatim)
```css
.library-browser{display:flex;flex:1;flex-direction:column;min-height:0;gap:10px}
.library-virtual{overflow:auto;scrollbar-width:thin;overflow-anchor:none;flex:none;scrollbar-gutter:stable}
.library-space{position:relative}
.library-preview{margin:0;flex:1;min-height:0;background:var(--card);display:grid;place-items:center;position:relative}
.library-preview img{position:absolute;width:100%;height:100%;object-fit:contain;image-rendering:pixelated}
.engine-grip{position:fixed;right:calc(var(--engine-panel) - 5px);top:0;height:100%;width:11px;cursor:ew-resize;touch-action:none;z-index:var(--z-tooltip)}
.engine-grip:after{content:'';display:block;margin:0 auto;height:100%;width:2px;background:var(--border)}
.engine-grip:is(:hover,:focus-visible,:active):after{background:var(--primary)}
```
### DOM/Class Contract
Adapt existing parent layout rules to fill remaining height. Place .library-virtual > .library-space > absolute swatch buttons then sibling figure.library-preview in .library-browser. Use grid clientWidth divided by 56 rounded down for columns (min one), ceil width/columns for pitch, 4px gaps. Rows min(8,total rows,floor(available height*.46/pitch)), at least one for results. All remaining space for proportional original. Virtualize itch.io with one column and fixed existing card height, keep import actions. Preserve existing controls and text. Host sibling .engine-grip focusable vertical separator with aria values, pointer capture, direct CSS variable updates while dragging, ease-out 160ms on release, reduced motion instant. 320 min, 420 default, 560 expanded, 45vw max prioritized. Release within 22px snaps to nearest, otherwise free resize. Below 200 raw close via existing close path, keep previous settled width. Arrow keys 10px, Home close, End max, Enter/double click reset. Clamp on viewport resize. Preserve existing mobile game.
### Copy Deck
| Key | String |
|---|---|
| separator | Resize library |
| empty | No matching assets. |
## Clarifications
### v1 — 2026-12-15 — Initial spec
Supersedes: none
