---
id: scene-layout-itch-assets
version: v4
domain: ui
owner-design: claudeAgent/claude-opus-5-5
implementer: codex/gpt-6.2-sol
substantial: true
title: itch.io library in the engine Assets tab, placed in Scenes via UploadThing
status: locked
platform: web
mockup: .scratch/engine-library/mockup.html
approved-at: 2026-12-16
---

# Ticket 06: itch.io assets in Scenes

> Make zero design decisions; implement exactly what this spec says. Where this spec and anything else disagree, this spec wins. Anything neither covers is a Stop Condition.
> Reuse the approved library UI as it is:
> - library B: `.scratch/engine-library/SPEC.md`, built as `engine/src/library.tsx` and `engine/src/virtual-library.tsx`;
> - tiles and credits: `.scratch/engine-credits/SPEC.md`, built as `engine/src/asset-detail.tsx` and `engine/src/credits.ts`.
>
> This ticket only mounts that UI in the Rails Assets tab and replaces its old "apply to floor" ending with "Add to scene".

## Scope

### Goal

Ticket 04 left the itch.io library orphaned, which was wrong: browsing itch.io assets was the point of the engine. In dev, an admin browses the local itch.io library in the engine's **Assets** tab and picks an image, or a tile they cropped. Once its credits are confirmed, they add it to the current Scene. On adding, the image is uploaded to UploadThing (the user's decision, 2026-12-16), so publishing the Layout makes it live in production without a deploy.

### In scope

- **Assets tab source switch:** **Scene art** shows the ticket 04 route images. **itch.io** shows the existing library and its detail, dev only.
- An **Add to scene** action, with upload, dedupe and element creation.
- An `upload` field on `AssetElement`, plus its Convex validators, rendering, geometry and engine inspector support.
- A Convex upload action and table, restored from HEAD's `convex/hallUpload.ts` pattern.
- The `uploadthing` dependency, restored.

### Out of scope

- Showing credits to players in the game; this is a follow-up decision for the user.
- Changes to the library's own grid, filters, import, review or tile UI.
- Mobile.
- Production Convex data writes. Code deploys are also out of scope: do not deploy.

### Read first

1. This spec.
2. `.scratch/scene-layout/spec.md` v1.2 and `.scratch/scene-layout/engine/SPEC.md` v5 (the Rails UI).
3. `.scratch/engine-library/SPEC.md` and `.scratch/engine-credits/SPEC.md`, with their mockups.
4. HEAD's upload path:
   - `git show HEAD:convex/hallUpload.ts`
   - `git show HEAD:convex/hallPublishing.ts`
   - `git show HEAD:convex/hallPublishingFields.ts`
   - `git show HEAD:engine-bridge/publishing.ts`
5. `convex/_generated/ai/guidelines.md` and `.agents/skills-library/convex-test/SKILL.md`.
6. Ticket 05's result, which changes the stacking in `Scene.tsx`. Build on it.

## Ownership

| Agent | May edit | Read only |
|---|---|---|
| implementer | `engine/src/**`, `engine-bridge/**`, `convex/schema.ts`, `convex/layoutUpload.ts` (new), `convex/layoutUploads.ts` (new), `convex/layoutUpload.test.ts` (new), `convex/layoutPublishing.ts`, `convex/layoutPublishingFields.ts`, `convex/model/layouts.ts`, `convex/layoutPublishing.test.ts`, `src/routes/_authed/-components/**`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.scratch/scene-layout/issues/06-itch-assets.md`, `.scratch/scene-layout/shots/06/**` | `scripts/itch/**`, `engine/server/**`, every `-assets/` image |

Every path not listed under **May edit** MUST NOT be created, modified, renamed or deleted.

## Interfaces

```ts
// engine-bridge/layout-types.ts — additions
export type LayoutCredit = {
  packId: string; pack: string; image: string; originalHash: string // sha256 of the original file
  width: number; height: number                                    // original image px
  source: string; creator: string; license: string; licenseLink?: string
  attribution: string; evidence: string; confirmed: true
  crop?: { x: number; y: number; size: 16 | 32 | 64 }
}
export type UploadSource = {
  url: string          // UploadThing ufsUrl, https only
  key: string          // UploadThing file key
  sha256: string       // of the uploaded bytes
  width: number; height: number      // uploaded image px (crop size when cropped)
  footprint: Rect      // alphaFootprint() of the uploaded image, image px
  credit: LayoutCredit
}
export type AssetElement = { /* ticket 03 fields unchanged */ upload?: UploadSource }
// Invariant: upload present ⇔ routeId === 'upload' && asset === sha256 + '.' + ext.
// validateSnapshot enforces the invariant, an https URL, 64-hex sha256, positive integer size,
// a footprint inside the image, and completeReview(credit) && publishableLicense(credit.license).

// convex/layoutUpload.ts ('use node')
export const upload: action({ bytes: v.bytes(), credit: layoutCredit }) → UploadSource minus credit
//   admin only (reuse the ticket 02 admin check), bytes ≤ 3 MiB, PNG/JPEG/WebP checked with HEAD's readImage/completePng,
//   uncropped: sha256(bytes) === credit.originalHash and size === credit size; cropped: PNG with size === crop.size
//   dedupe: layout_uploads.by_sha256 hit → return the stored row without uploading again
//   UploadThing via UTApi with env.UPLOADTHING_TOKEN; missing token → error 'UploadThing is not configured.'
//   failure → 'Upload failed. Try again.'

// convex/schema.ts
layout_uploads: defineTable({ sha256: v.string(), key: v.string(), url: v.string(), width: v.number(),
  height: v.number(), footprint: rect, uploadedAt: v.number() }).index('by_sha256', ['sha256'])
// The draft save in convex/layoutPublishing.ts rejects an element whose upload.sha256 has no layout_uploads row with the same url and key:
// 'Upload the image again.'

// engine-bridge/layout.ts: LayoutBackend gains
upload(bytes: ArrayBuffer, credit: LayoutCredit): Promise<Omit<UploadSource, 'credit' | 'footprint'>>
// The footprint is computed in the engine before the element is created: decode the uploaded bytes to a canvas,
// take the alpha rows, and call src/routes/_authed/-components/alphaFootprint.ts (pure; import it, don't copy it).
```

- **Rendering:** `LayoutAsset` renders an `upload` element with `src = upload.url` and natural size `upload.width × upload.height`. Everything else is the same as route images: look, repeat, stacking from ticket 05 and behaviours.
- **Geometry:** a sprite Obstacle box and `assetFootY` use `upload.footprint`, scaled exactly like the build-time footprints.
- **Engine `images()`:** in addition to the route images, it lists every upload used by any Scene's live or draft Layout. These appear under **Scene art** in the group "Uploaded", after the route groups, so they can be reused without a new upload.

## Constraints

- Show the **itch.io** source only when `import.meta.env.DEV`; the library middleware is dev only. In production the source switch is hidden and the Assets tab shows **Scene art**.
- **Add to scene** is enabled only when:
  - an image or tile is selected in the library;
  - `publishingEligible(credit, evidence)` is true;
  - no upload is running.

  Otherwise the button is disabled and a hint explains why (see the Copy Deck).
- **Add to scene** does the following, in order:
  1. Read the selected bytes. For an original, read the library image file. For a tile, read the PNG of the crop, rendered exactly as `useTile` renders it.
  2. Call `backend.upload`.
  3. Decode the bytes and compute the footprint.
  4. Run `applyEdit` with `add`, using `id = 'itch-' + sha256.slice(0, 8)`; on a clash, add `-2`, `-3` and so on. Use `routeId: 'upload'`, `asset: sha256 + ext`, `plane: 'floor'` and `scale: 1`. Place it like a ticket 04 route-image add: horizontally centred on the current camera view, with `y` as in ticket 04's add.
  5. Select the new element and switch the left rail to **Outline**.

  The add is one undo step. A failure leaves the Layout unchanged and shows the error alert.
- The inspector header subtitle for an upload element reads `{credit.image} · {plane label}`. The inspector gains a **Credit** section, collapsed by default, with one read-only line in the `asset-detail-credit` format, built from the element's `credit`.
- Reuse the engine primitives (`Segments`, `Button`, `Section`, alerts) and the existing library and detail CSS. New CSS uses only the `lo-` prefix, and only for the source switch row.
- Restore `uploadthing` as `catalog:` in `package.json` and as `^7.7.4` in the `pnpm-workspace.yaml` catalog. Run `vp install`. MUST NOT add any other dependency.
- MUST NOT commit, push or deploy. Do not write production Convex data. DEV `pnpm exec convex dev --once` is allowed.
- Formatting: run `vp fmt` on the files you touch only.

### Forbidden patterns

```bash
! rg -n "hall_|hallPublishing|hallUpload" convex src engine/src engine-bridge
! rg -n "Apply to floor|options\.keep\(" engine/src
```

## Gates

```bash
vp install
pnpm exec convex dev --once
vp check
vp test
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine build
pnpm --filter @prehog/engine verify:ds
node --test engine/src/logic/*.test.mjs
vp build
```

### Manual checklist

Use the dev server already on port 3000 in the main checkout. Save each screenshot to `.scratch/scene-layout/shots/06/`.

1. `/application?engine` → **Assets** → **itch.io**. The library grid shows real covers and thumbnails. Save as `itch-grid.png`.
2. Pick an image whose credits are not confirmed. **Add to scene** is disabled and shows the blocked hint. Confirm the credits. The button enables.
3. **Add to scene** with an original. The button shows "Uploading…". The element appears, selected, centred in the view, and the Outline lists it under Floor plane. Save as `itch-added.png`.
4. Crop a 32 px tile, then add it. A second element appears. Adding the same image again makes no second UploadThing upload: the `layout_uploads` row count stays the same.
5. Set the Obstacle to **Sprite**. The box sits at the image's opaque bottom.
6. Publish. A second, non-admin tab shows the element loaded from the UploadThing URL without a reload.
7. Remove `UPLOADTHING_TOKEN` from the DEV env for one try, or stub the action to throw. The alert reads "UploadThing is not configured." and the Layout is unchanged. Restore the token after.
8. `vp build` and preview. The engine's Assets tab has no source switch, and **Scene art** → **Uploaded** lists the published upload.

## Tests

```ts
// convex/layoutUpload.test.ts (convex-test; stub UTApi)
test('non-admin upload is rejected', () => {})
test('same sha256 twice uploads once and returns the stored row', () => {})
test('uncropped bytes must match credit.originalHash', () => {})
test('saveDraft rejects an upload element without a layout_uploads row', () => {})
// engine/src/logic/layout-edit.test.mjs
test('add upload element derives id itch-<sha8> and suffixes on clash', () => {})
test('validateSnapshot rejects an upload element with an unconfirmed or restrictive credit', () => {})
```

## Stop Conditions

- Stop and ask if `UPLOADTHING_TOKEN` is missing from DEV Convex env. Report it; don't create the token.
- Stop and ask on any visual, copy or behaviour question this spec doesn't answer.
- Stop and ask if a gate can't pass without editing a file outside ## Ownership.
- Stop and report on a provider capacity, quota or rate-limit error.
- Settle mechanical gaps yourself and list them under **Assumptions**.

## UI Addendum

### Grill Summary

The user wants the itch.io browser back as the source of new Scene assets, with uploads through UploadThing (decided 2026-12-16).

### Approval

- Library B (2026-12-15) and tiles and credits (2026-12-15) are already approved.
- Rails (2026-12-16) is approved.
- This ticket only joins them; it adds no new layout.

### Mockup

- Library: `.scratch/engine-library/mockup.html`
- Detail: `.scratch/engine-credits/mockup.html`
- Rails: `.scratch/scene-layout/mockup.html`

### DOM/Class Contract

```html
<!-- top of the Assets tab, under .lo-tabs; DEV only -->
<div class="lo-source"><Segments label="Source"><Button aria-pressed>{assets.sceneArt}</Button><Button aria-pressed>{assets.itch}</Button></Segments></div>
<!-- itch.io: the existing <Library/> fills the rest of the rail; selecting an item opens the existing <AssetDetail/> in the rail -->
<!-- AssetDetail footer: put this button before the existing tab toggle -->
<Button data-detail-action data-add-to-scene disabled={!eligible || busy}>{busy ? assets.uploading : assets.add}</Button>
<small class="asset-detail-note" role="status">{hint}</small>
```

```css
.lo-source{padding:0 10px 8px}
.lo-source [role=group]{width:100%}
.lo-source button{flex:1}
```

### Copy Deck

| Key | Copy |
|---|---|
| assets.sceneArt | Scene art |
| assets.itch | itch.io |
| assets.uploaded | Uploaded |
| assets.add | Add to scene |
| assets.uploading | Uploading… |
| assets.blocked | Confirm rights & credits first. |
| assets.noSelection | Pick an image or tile. |
| assets.notConfigured | UploadThing is not configured. |
| assets.failed | Upload failed. Try again. |
| inspector.credit | Credit |

## Clarifications

### v1 — 2026-12-16 — Initial spec

- This is the first version.

### v2 — 2026-12-16 — Formatting baseline

Supersedes: § Gates (`vp check` only)

- About 80 files that this ticket doesn't touch already fail `vp fmt --check` (baseline). They are not a gate failure and not a Stop Condition. Replace `vp check` with these three:
  - `vp fmt --check <every file you touched>`, which must pass;
  - `vp lint`, with no new errors in touched files;
  - `pnpm exec tsc --noEmit -p .`, which must pass.
- Don't format files you don't touch.

### v3 — 2026-12-16 — Convex config and footprint order

Supersedes: § Ownership (adds two paths); § Interfaces (upload action args, footprint order)

- May edit: `convex/convex.config.ts`, to restore the optional `UPLOADTHING_TOKEN` env declaration, and the regenerated `convex/_generated/**`.
- The engine decodes the selected bytes and computes `footprint` with `alphaFootprint` before it uploads. The footprint goes to `upload({ bytes, credit, footprint })`. The action stores it in `layout_uploads` and returns it. On a dedupe hit, the action returns the stored footprint.

### v4 — 2026-12-16 — Implementation deviations (planner-implemented)

Supersedes: § Interfaces (images source, image parsing); § UI Addendum (credit UI)

- Credits and license use HEAD's approved licfix `Select` and the `.credit` line in `layout-itch.tsx`. AssetDetail is not mounted.
- The "Uploaded" list in Scene art comes from `backend.uploads()`, which is the `layoutUploads.used` query.
- The image type and size come from `engine-bridge/image-info.ts` (PNG, JPEG and WebP, with completeness checks). It replaces `image-size`, which the Vitest runner can't load. The action imports UploadThing lazily.
- `alphaFootprint` moved to `engine-bridge/alpha-footprint.ts`, and the old path re-exports it. The engine can't import from `src/` (verify:ds).
- The Inspector Credit section starts expanded.
- A new upload is placed at x 45, y 40 with scale 1, the same as ticket 04's add.
