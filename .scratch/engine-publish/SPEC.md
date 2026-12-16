---
id: engine-publish
version: v1
domain: ui
owner-design: codex/gpt-6.3-astra
implementer: codex/gpt-6.2-sol
substantial: true
title: Milestone 5 personal hall publishing
status: locked
platform: web
mockup: .scratch/engine-publish/mockup.html
approved-at: 2026-12-15
---
# Personal hall publishing
## Scope
### Goal
Ship local editor to Convex drafts, UploadThing and live hall with atomic revisions and rollback.
### In scope
- One scene and floor, admin controls, authenticated transport, server and player, tests and docs.
### Out of scope
- Production deployment, real publication, changes to other game scenes, mobile design.
## Ownership
| Agent | May edit | Read only |
|---|---|---|
| implementer | `engine/src/**`, `engine-bridge/**`, `convex/**`, `src/routes/_authed/personal/**`, `src/components/game-ui/**`, `src/lib/**`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `docs/engine-v1.md`, `.scratch/engine-publish/live.mjs`, `tests/**` | `scripts/itch/**` |
## Interfaces
```ts
type Settings = {tile:number;opacity:number;hue:number}
```
## Constraints
- MUST read convex/_generated/ai/guidelines.md first. Use existing authenticated game Convex client, narrow same-origin and source checked bridge, no auth tokens to iframe. Every draft, history, upload, publish and rollback operation independently authorizes via Users.getCurrentUser(ctx)._id compared with env.ADMIN_ID, never caller ID. Node action via internal authenticated query. Validate bounded settings, file size, image format, provenance, confirmation and credit completeness server-side. Treat review as admin attestation. No untrusted URL fetch. Keep secrets in optional Convex UPLOADTHING_TOKEN using official server SDK. Never expose secrets in logs or code. No local credential needed for tests.
- MUST save explicit committed selection only. No writes/uploads on hover or adjustment. Only selected original or cropped image bytes, SHA-256 dedup across saves, server-derived URLs from successful uploads only. Keep provenance, license/attribution and modifications in draft and immutable snapshots. No upload for registered bundled assets. Allow original reset. Never silently approve missing rights. Block unconfirmed or stale reviews, including changed local evidence on publish. Handle stale draft or head via expected versions, no clobber. Load saved draft after reload. Publish saved draft only with explicit action, atomic live pointer plus revision and credits. Rollback creates new revision retaining history. Bounded indexed virtualized history, no visible pagination.
- MUST players subscribe once to small live hall state only while mounted, no private fields or draft dependencies. Render live even without engine, decode before swap, avoid stale races, bundled fallback on failure. Local edit precedence, restore latest live on editor detach. Keep unrelated work. Use isolated convex-test or equivalent and simulated UploadThing. Dev-only convex codegen and pnpm exec convex dev --once permitted after checks if safe, no production or actual data writes. Document commands, setup, limitations.
- MUST NOT commit, expose secrets, publish real content, deploy production, use worktrees or delegate.
### Forbidden patterns
```bash
! grep -R -n 'UPLOADTHING_TOKEN' engine/src src/routes/_authed/personal engine-bridge
```
## Gates
```bash
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine build
pnpm --filter @prehog/engine verify:ds
pnpm verify:ds
pnpm exec tsc --noEmit -p convex
node .scratch/engine-publish/live.mjs
```
### Manual checklist
1. Run new server tests, bridge, credit and app checks. Report any baseline failures.
2. Chrome port 3000 real hall fixture following .scratch/engine-library/live.mjs, mock authenticated client as needed, compare mockup dimensions at 320,420,560, zero new errors.
3. Verify editor closed player updates, offline fallback and rollback. No real upload or real records.
## Tests
```js
test('admin only including upload, invalid inputs and credits rejected',()=>{})
test('draft isolation, duplicate save, stale publish, atomic credits and rollback',()=>{})
test('player fallback, decode races and live updates without editor',()=>{})
```
Implement executable tests for these cases.
## Stop Conditions
- Report visual ambiguity, mechanical assumptions and unresolved blockers. Missing credentials should use mocked verification.
## UI Addendum
### Grill Summary
Existing milestone 5 decisions. User requested implementation first and inspection afterwards.
### Approval
Approved-at: 2026-12-15
> let's proceed with milestone 5, ill check everything afterwards
### Mockup
Path: `.scratch/engine-publish/mockup.html`
Chosen variant: Floor publishing subview, planner selected for post-implementation review
### CSS (verbatim)
```css
.pub{display:grid;gap:10px;padding:12px;overflow:auto}.pub-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.pub-row strong{margin-right:auto}.pub small{color:var(--muted-foreground);font-size:12px}.pub button:disabled{opacity:.45}.pub p{line-height:1.5;overflow-wrap:anywhere;margin:0}
```
### DOM/Class Contract
Add Publishing button to Floor heading, toggle subview replacing library and adjustments, preserve history and selection. Mirror .pub hierarchy in mockup using existing Mira primitives. Header button becomes Back. Dynamic material summary, credits, revision, status and date. Disable unavailable actions with reason, pending and errors in role=status. Inline confirm before publish and rollback with Cancel. Keep history rows virtualized. No mock data.
### Copy Deck
| Key | String |
|---|---|
| open | Publishing |
| save | Save draft |
| load | Load draft |
| publish | Publish |
| restore | Roll back |
| missing | Review credits before publishing. |
| denied | Admin access required. |
| confirm | Confirm |
| cancel | Cancel |
| history | Revision history |
| token | UploadThing is not configured. |
## Clarifications
### v1 — 2026-12-15 — Initial spec
Supersedes: none
