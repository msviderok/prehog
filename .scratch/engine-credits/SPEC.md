---
id: engine-credits
version: v1
domain: ui
owner-design: codex/gpt-6.3-astra
implementer: codex/gpt-6.2-sol
substantial: true
title: Milestone 4 Tiles and Credits
status: locked
platform: web
mockup: .scratch/engine-credits/mockup.html
approved-at: 2026-12-15
---
# Tiles and Credits
## Scope
### Goal
Apply a real cropped tile to the live floor and retain source and reviewed credits locally.
### In scope
- Desktop shared library including Floor, local review records, credit derivation, crop extraction, tests and docs.
### Out of scope
- Publishing, cloud storage, mobile UI, changes to gameplay or original imports.
### Read first
Both DESIGN.md files, docs/engine-v1.md, mockup.template.html and .scratch/engine-library/live.mjs for hall fixture.
## Ownership
| Agent | May edit | Read only |
|---|---|---|
| implementer | `engine/src/**`, `engine/server/**`, `engine-bridge/**`, `scripts/itch/**`, `docs/engine-v1.md`, `.scratch/engine-credits/live.mjs` | `src/**` |
## Interfaces
```ts
type Crop = { x:number; y:number; size:16|32|64 } // source pixels, top left
type Review = {creator:string; license:string; attribution:string}
```
## Constraints
- MUST use real imported packs, expose only public metadata plus bounded licenseEvidence and bundled notice text on demand from credits.json (support existing cached imports). Never return private fields. Keep local endpoint checks. Validate source links. Full catalog stays virtualized. Store reviews locally in namespaced browser storage by pack/upload and optional image hash, invalidate stale evidence, handle malformed/unavailable storage. Explicit user confirmation only, never autoapprove. No real user records changed in tests.
- MUST derive active credit from committed assignment, including pack/title, image, creator, source, license and link when available, attribution even for CC0, crop coordinates and edits. Include reusable eligibility check that fails closed on missing, uncertain or unconfirmed rights. Show pending review for conflicting notices. Keep local experimentation available. Override beats pack, reset returns to inheritance. Preserve unrelated overrides.
- MUST use real original pixels, correct rectangular aspect, integer complete cells only, disable too-small grids. Keyboard arrows and pointer move selection, display isolated crop, Use tile keeps in local library and applies in Floor via existing history, compare, undo and restore. Use deterministic ID from parent and crop. Persist derived metadata locally and regenerate tiles from originals. Keep existing image URL allowlist strict, extend only for bounded registered tile IDs, no arbitrary URLs or paths. Avoid stale loads or accidental commits. No dependencies.
- MUST NOT write to original packs, Convex, UploadThing or grant rights in tests outside isolated fixtures.
### Forbidden patterns
```bash
! grep -En 'Next page|Previous page|setPage|innerHTML' engine/src/library.tsx
```
## Gates
```bash
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine verify:ds
pnpm --filter @prehog/engine build
pnpm verify:ds
python3 -m unittest discover -s scripts/itch
node .scratch/engine-credits/live.mjs
```
### Manual checklist
1. Chrome on port 3000 hall fixture, compare mockup and live at 320/420/560, record widths and control measurements, zero new console errors.
2. Verify real pixels in floor, keyboard and pointer, restore, undo, library return, resize, failed image, rectangular sheets, last valid cell.
3. Test inherited, overridden, reverted and reloaded reviews in isolated context, evidence visibility, incomplete review blocks readiness, no credit change on hover. Run bridge and pure logic tests.
## Tests
```js
test('inherited credits, overrides, incomplete or stale evidence fail closed',()=>{})
test('crop bounds, rectangular sheets, deterministic IDs and provenance',()=>{})
```
Write executable tests including invalid IDs and pure logic. Document commands and limitations.
## Stop Conditions
- Ask on visual ambiguity. Follow mockup for mechanical gaps and report assumptions.
## UI Addendum
### Grill Summary
B dedicated tabs, persistent local review, 16/32/64 grid. Desktop only.
### Approval
Approved-at: 2026-12-15
> b
### Mockup
Path: `.scratch/engine-credits/mockup.html`
Chosen variant: B
### CSS (verbatim)
```css
#scroll{overflow:auto;min-height:0;flex:1;scrollbar-width:thin;padding:2px}
.row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0}
h3{font-size:13px;margin:0 auto 0 0}label{display:grid;gap:5px;margin:10px 0;color:var(--muted-foreground)}
select,input{width:100%;min-width:0;color:var(--foreground)}input{cursor:text}
a,#flag,#note{color:var(--chart-1)}small{color:var(--muted-foreground);font-size:12px}
hr{border:0;border-top:1px solid var(--border);margin:14px 0}
details,p{line-height:1.55;overflow-wrap:anywhere}summary{cursor:pointer}
#sheet{width:100%;display:block;cursor:crosshair;background:var(--card)}
canvas{image-rendering:pixelated}#crop{width:94px;height:94px;background:var(--card)}
#caption{flex:1;line-height:1.7}#credit{border-left:2px solid var(--primary);padding-left:10px}
#apply,#save{background:var(--primary)}button:disabled{opacity:.45;cursor:default}
[hidden]{display:none!important}#navtabs button{flex:1}
```
### DOM/Class Contract
Scope CSS under .asset-detail, prefix IDs or convert to scoped classes. Mirror aside hierarchy in template, replacing demo nav and static game with existing shell. Use Mira primitives, width 100%, inner padding 12px, gap 10px, header and footer fixed around scroll body. In .asset-info for imported assets add Tiles & credits button. Opens detail for committed image, Back restores browser. Pack and image fields use existing Filter or current selection plus Back to virtual grid for long lists. No massive select. Two equal tab buttons with pressed state. Match template controls, evidence details, canvas and status footer. Use token --border for grid and --chart-1 selection. Do not copy demo assumptions about CC0 or square images. Show unknown license blank. Existing labels verbatim from template, plus below.
### Copy Deck
| Key | String |
|---|---|
| open | Tiles & credits |
| return | Back |
| tabs | Tiles / Credits |
| confirm | Confirm rights & credits |
| reset | Use pack defaults |
| disabled | Publishing blocked |
| unavailable | Image unavailable |
| small | No complete tiles |
| storage | Could not save locally |
| apply | Use tile |
## Clarifications
### v1 — 2026-12-15 — Initial spec
Supersedes: none
