---
id: engine-motion
version: v2
domain: ui
owner-design: codex/gpt-6.3-astra
implementer: codex/gpt-6.2-sol
substantial: true
title: Engine reveal and asset preview
status: locked
platform: web
mockup: .scratch/engine-motion/mockup.html
approved-at: 2026-12-15
---
# Engine reveal
## Scope
### Goal
Instant previews and a proportional game throughout docking.
### In scope
- Reveal B and preview in shared library including floor mode.
### Out of scope
- Publishing, milestone 4, other UI.
## Ownership
| Agent | May edit | Read only |
|---|---|---|
| implementer | `src/components/game-ui/EngineToggle.tsx`, `src/components/game-ui/engine-frame.css`, `engine/src/library.tsx`, `engine/src/styles/editor.css`, `.scratch/engine-motion/live.mjs` | `engine-bridge/**` |
## Interfaces
None — no interface change.
## Constraints
- MUST preserve bridge, active game, keyboard instant toggle, mobile dock, asset selection and filters. Use real layout insets with existing ResizeObserver. Measure actual docked offsets for width presets. Animate from full inset to docked and reverse via WAAPI, no transform on frame. Respect reduced motion immediately. Avoid stale close callbacks. Ensure sidebar can reopen.
- MUST NOT animate a bitmap, remount game or change camera code.
### Forbidden patterns
```bash
! grep -E 'scale[X-Y]?\(' src/components/game-ui/EngineToggle.tsx
```
## Gates
```bash
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine verify:ds
pnpm --filter @prehog/engine build
node .scratch/engine-motion/live.mjs
```
### Manual checklist
1. Compare live and mockup preview height and timing in Chrome, record values. Reuse temporary hall fixture patterns in directory named by /tmp/prehog-engine-checkdir (motion.mjs, library.mjs) without altering existing checks. Zero new console errors.
2. Test  desktop, 390, 600, reduced motion, closing and reopening, no game transform or remount. Verify actual layout changes mid-transition.
3. Check pointer and keyboard previews without committing, scrolling, fallback, footer access.
## Tests
```js
test('preview follows pointer and focus', async()=>{ /* assert matching original image and stable selection */ })
test('proportional frame', async()=>{ /* sample real frame insets, computed transform none and same game node */ })
```
Implement these as executable browser assertions in live.mjs.
## Stop Conditions
- Ask on visual ambiguity. Follow mockup for mechanical gaps and report assumptions.
## UI Addendum
### Grill Summary
B short reveal, 160ms enter 130ms exit.
### Approval
Approved-at: 2026-12-15
> b
### Mockup
Path: `.scratch/engine-motion/mockup.html`
Chosen variant: B
### CSS (verbatim)
```css
.engine-sidebar {transform:translateX(16px);opacity:0;clip-path:inset(0 0 0 100%)}
@media(max-width:720px){.engine-sidebar{transform:translateY(16px);clip-path:inset(100% 0 0)}}
.engine-sidebar[data-motion="true"]{transition:transform 130ms var(--ease-out),opacity 130ms var(--ease-out),clip-path 130ms var(--ease-out)}
.engine-sidebar[data-visible]{transform:none;opacity:1;clip-path:inset(0);transition-duration:160ms}
@media(prefers-reduced-motion:reduce){.engine-sidebar[data-motion="true"]{transition:none}}
.library-preview{margin:8px 10px;display:grid;place-items:center;background:var(--card);height:160px}
.library-preview img{height:100%;max-width:100%;min-height:0;object-fit:contain;image-rendering:pixelated}
@media(max-height:520px){.library-preview{height:min(160px,23dvh);min-height:0;margin:4px}}
```
### DOM/Class Contract
Replace conflicting rules. Scope transition duration to motion true. Wrap swatches and figure.library-preview>img in .library-browser (grid min-height:0; grid-template-rows:minmax(0,1fr) auto; at max-height 520px use one row and columns 1fr 38%). Keep existing grid scroll styles and metadata below, transfer grid placement and min heights to wrapper, add 160px to desktop library minimum so swatches stay usable. Preview original, alt asset label, immediately on hover/focus/touch selection, fallback current then first, no extra writes, clear on no results. Preserve existing controls. No mockup dev bar.
### Copy Deck
| Key | String |
|---|---|
| error | Preview unavailable |
| empty | No preview |
## Clarifications
### v1 — 2026-12-15 — Initial spec
Supersedes: none
### v2 — 2026-12-15 — Mobile parity
Supersedes: § UI Addendum CSS mobile height only
The iframe measures 45% of host height on mobile. Pass host 23dvh equivalent via existing engine.scene viewport metadata (allow engine/src/main.tsx and engine-bridge message types if needed), or use the exact ratio 23/45 for bottom dock CSS. Preserve short desktop behavior. Match 160px at 600 and 390 wide by 844 high. Keep swatches scrollable and footer reachable. Assert parity in live.mjs, rerun gates and report before and after.
