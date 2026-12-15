# Prehog Engine v1

The first test is to compare 30 locally indexed floor materials in 30 seconds in the running personal hall, keep one, and publish it with accurate credits. The player keeps moving and the scene never reloads.

## Editor and game

- Keep Prehog on Solid 1 and Base UI Solid. Add an independently compiled Solid 2 and UI SDK editor workspace under engine/ with its local integrations in engine/server/. Enable the editor with `?engine` through the existing development command on port 3000. Keep editor code out of player builds. Defer remote admin hosting.
- Keep the running game in the top-level window. Load only the editor sidebar in an iframe. Share only a small typed protocol in engine-bridge/ for readiness, inspect mode, selection, editable properties, preview and restore. Validate message origin, source and payload. Register editable objects explicitly. Keep the game usable with the editor closed or removed.
- Give the compact dark editor its own author-designed shadcn preset. Keep game tokens, components.json and DESIGN.md untouched. Use shadcn preset b5de5C2ni and the engine design verifier.
- Hide the existing debug button in milestone 1. Defer moving debug tools into the editor.

## Editing

Select the floor in inspect mode. Show relevant materials with search, categories, favorites, recent previews and an option to browse everything. Infer tags from paths and metadata and allow correction. Hover or use arrows to preview, compare against the current choice, click to keep, Escape to cancel and undo to reverse a change. Expose texture, tiling, opacity and tint. Keep previews and browsing local after indexing. Preserve the last good image until the next is ready and ignore stale loads.

## Acquisition and credits

Discover free packs using itch.io feeds. Start butlerd with the local editor, authenticate once and keep credentials local. Import on explicit request. Choose an available zero-cost option, retain a creator support link and never purchase automatically. Report access restrictions. The first experiment must establish how well this works with real packs.

Keep packs and their originals outside Git in a persistent local library. Index individual textures and support fixed-grid tileset slicing. Deduplicate by content hash. Record creator, pack and asset names, source, license and link, required attribution and modifications, including CC0 provenance. Read bundled license and README files. Assets inherit pack metadata with individual overrides. Flag uncertainty for review. Allow local previews and block publishing until rights and required credits are confirmed. Derive active credits from assignments and preserve attribution with each revision.

## Publishing

Preview in memory. Save an unpublished Convex draft and upload only selected new files to UploadThing. Publish through an admin-authorized operation that updates the scene configuration and credits together. Keep revisions for rollback. Keep credentials and editor-only data out of player responses.

Use one small reactive Convex query per active scene. Players receive published overrides live, load textures directly from UploadThing and fall back to bundled assets if needed. Avoid per-asset subscriptions and database work on hover. After initial integration, changes to registered properties require no code deployment.

## Milestones

0. Test authenticated discovery, download, extraction and credit capture for ordinary ZIPs and Butler builds. Record unsupported cases before committing to the integration.
1. Verify the custom preset on real Solid 2 controls, embed the Solid 1 game and hide the debug button.
2. Inspect the floor and swap existing textures live.
3. Connect discovery, automated imports and the local browser.
4. Complete credit review, license checks and tileset extraction.
5. Connect UploadThing and Convex. Test draft isolation, live publication, rollback, credits and fallback with the editor offline.

Defer general scene editing, physics and animation tools, scripting, plugins and collaborative editing.

## Milestone 0 results

Tested on macOS arm64 with Python 3.13 and Butler 15.32.0. The local probe uses [butlerd](https://itch.io/docs/butler/launcher-integration.html) over stdio. The free textures feed returned 36 projects. A saved profile worked across restarts. Both selected downloads completed without browser checkout, manual archive handling or a purchase.

| Project | Upload | Images | Distinct file hashes | Credit evidence |
| --- | --- | ---: | ---: | --- |
| [Tiny Texture Pack 2](https://screamingbrainstudios.itch.io/tiny-texture-pack-2) | Hosted ZIP 6021312, 128×128 | 160 | 157 | License.txt |
| [PVFX Foundry](https://nerijs.itch.io/pvfx-foundry) | Butler build 18667845 | 2,808 | 2,806 | Current and legacy license and README files |

Verified image integrity and hashes separately with Pillow. Of 18 same-named 128×128 textures in the tour, 17 matched the imported pixels exactly. Wood_12 differed. File hashes detect exact duplicates, but recompression can change the hash. Treat pixel matches as leads for credit review.

### Running the probe

Use Python 3.11+ and Butler on PATH or in the local folder below. Run the login command once on a new machine. The API key goes into a hidden prompt.

```sh
python3 scripts/itch/probe.py --login
python3 scripts/itch/probe.py
python3 scripts/itch/probe.py https://screamingbrainstudios.itch.io/tiny-texture-pack-2 --metadata
python3 scripts/itch/probe.py https://screamingbrainstudios.itch.io/tiny-texture-pack-2
python3 scripts/itch/probe.py https://screamingbrainstudios.itch.io/tiny-texture-pack-2 --download 6021312
python3 scripts/itch/probe.py --tag pixel-art https://nerijs.itch.io/pvfx-foundry --download 18667845
python3 -B scripts/itch/test_probe.py
```

The private folder at `~/Library/Application Support/Prehog/itch/` holds the Butler profile database and per-upload directories with extracted files and credits.json. Keep the database private. The probe refuses duplicate imports. It retains extracted originals, discarding temporary download staging.

The probe accepts projects currently in the selected free feed. It requires an explicit upload ID because packs can contain multiple resolutions and editions. It limits advertised download size to 64 MiB for this experiment. External downloads, standalone RAR files and paid or restricted flows remain outside the test. The limit does not bound expanded size. Before general use, add extraction quotas and validate archive contents. Project HTML parsing is provisional. License text and creator metadata are evidence for review. No rights are automatically approved.

## Milestone 1

Run `pnpm dev` and select **Engine** in the game, or append `?engine` to a scene URL. The [editor](http://localhost:3000/?engine) attaches alongside the running game. Only the sidebar uses a separate iframe. Closing it removes the frame and discards local material overrides without restarting gameplay. On narrow screens the controls dock below the game.

Fit, Tablet and Phone change the width of the actual game container. The [component playground](http://localhost:3000/?engine=components) uses the same sidebar. Sample controls affect only its preview. Alt+D still opens the existing debug controls in the game.

The editor uses Solid 2, UI SDK Solid and the Mira preset from [shadcn/create](https://ui.shadcn.com/create?preset=b5de5C2ni). See [engine design rules](../engine/DESIGN.md). Run the engine package's check, build and verify:ds scripts independently of the game.

## Milestone 2

Open [the engine](http://localhost:3000/?engine) and enter the personal hall. Choose **Inspect**, then click the highlighted floor or choose **Floor** in the toolbar. The inspector edits the base material. The dirt overlay and beam remain in place.

- Hover a texture or use the arrow keys. Home and End jump to either end. Hold C to compare with the selected texture.
- Click or press Enter to keep a choice. Escape cancels a preview, then closes the inspector. Adjust tile size, opacity and hue with the sliders.
- Undo with the toolbar or Cmd/Ctrl+Z while editing. Reset restores the original material. Closing the inspector keeps the selection during the current hall session. Reloading or leaving the hall clears it.

The personal hall registers 42 bundled textures from the tour with the editor. The editor sends names and bounded numeric properties. The game resolves names locally and waits for image decode before replacing the floor. No editor changes are persisted or published.

Run `node --test engine-bridge/floor.test.mjs` for the message, decode and cleanup checks.

## Milestone 3

Open **Engine → Asset library → itch.io** from any scene to browse free packs. Pick an upload when a pack has multiple eligible ZIPs. In the personal hall, choose **Inspect → Floor** to preview imported textures directly on the floor. The default material filter uses filenames and pack metadata. Choose **All** to include effects and sprite sheets.

The local dev server needs the signed-in Butler profile described above and Python 3.11+ with Pillow and WebP support. Install Pillow with `python3 -m pip install Pillow` in the environment used to start the server. Imported files, thumbnails and source credit reports stay on disk outside Git. Favorites, recent choices and custom tags stay in browser storage. No database or UploadThing account is needed for browsing or previewing.

The importer limits ZIP downloads to 64 MiB. It checks the unpacked size and file count after extraction, so these checks do not bound temporary disk usage during extraction. Only import packs you trust. Captured credits still need license review before publication. Floor edits remain session-only.

Run `python3 -B -m unittest discover -s scripts/itch` for indexing and import validation.

### Desktop library and dock

The asset library and Floor inspector use one continuous scrollable grid. Search and filters return to the first row. Arrow keys move through the results, and Home and End jump to either end of the filtered catalog. The preview uses the original image and takes the remaining space below the grid. The itch.io results also scroll continuously and retain their cover, source and import controls.

Drag the desktop separator to resize the dock. Release near 320, 420, 560 px or the 45% viewport limit to snap. Release below 200 px to close. The last settled width is saved locally. On the focused separator, Left and Right resize in 10 px steps, End maximizes, Home closes, and Enter resets to 420 px. Double-click also resets. The game camera uses the resized frame throughout the drag.

## Milestone 4

On the desktop dock, select an imported image in **Asset library** or **Floor**, then open **Details → Tiles & credits**. **Back** returns to the same virtualized library. Pack and image names identify the current source. Use the existing search and filters to change them.

- **Tiles** selects complete 16, 32 or 64 px cells from the original sheet. Click a cell or focus the sheet and use the arrow keys. **Use tile** saves a derived library entry and, in Floor, applies it through the existing session history. Hover to preview, hold C to compare, and use Undo or Reset to restore a material.
- **Credits** shows captured listing evidence and bundled notices. Review the terms, enter the creator, license and attribution, and explicitly confirm. Enter `None` when attribution is unnecessary. CC0 still retains provenance. Pack reviews are inherited unless an image override exists. **Use pack defaults** removes only the current image override. A crop inherits the original image's review.
- The credit line follows the committed assignment and includes source, asset, crop coordinates and Floor settings. Missing, stale, incomplete or restrictive rights leave publishing blocked. Multiple bundled notices require review. Reviews are tied to the evidence revision and live in this browser profile. No publication or upload operation is available in this milestone.
- Tile records store the source pack/upload, image hash, coordinates and size. The local server re-registers these identifiers when the library loads and regenerates PNGs from the hashed original. Original files are read-only. Floor assignments remain session-only. The browser library keeps up to 256 derived tiles, and evidence exceeding the display bounds stays unconfirmed.

Run the milestone gates from the repository root. The Chrome fixture uses the running port 3000 and an isolated browser context. It requires the existing milestone 3 fixture (`PREHOG_ENGINE_CHECKDIR`, or the path recorded in `/tmp/prehog-engine-checkdir`), Google Chrome and the cached Tiny Texture Pack 2, Prototype Textures and PVFX Foundry packs. Tests use fictitious local review values and make no imports.

```sh
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine verify:ds
pnpm --filter @prehog/engine build
pnpm verify:ds
python3 -m unittest discover -s scripts/itch
node --test engine-bridge/*.test.mjs engine/src/*.test.mjs
node .scratch/engine-credits/live.mjs
```

## Milestone 5 · Personal hall publishing

1. In the development app, enter the personal hall and open **Engine → Asset library**. Choose a floor material and commit the selection with a click or Enter. Confirm rights and credits in **Tiles & credits** for imported material.
2. Open **Publishing → Save draft**. **Load draft** restores a saved selection after an editor or browser reload. Saving an imported selection sends its original image or extracted tile. Convex deduplicates uploads by SHA-256. Registered bundled textures and **Reset** use the existing game assets.
3. Choose **Publish → Confirm** to advance the live revision. Choose **Roll back → Confirm** on an older revision to restore its settings and credits as a new revision. Revision history loads as you scroll. Leave the editor to see the current live floor.

The game uses its existing authenticated Convex client. Set `ADMIN_ID` to the Convex user document ID and configure `UPLOADTHING_TOKEN` in the target development deployment for new imported files. The editor checks current library evidence again on Save and Publish. A license review is an admin attestation. This browser's review and matching local evidence are needed to publish imported drafts. A saved draft can still be loaded from the CDN when its local source is missing.

Accepted originals are PNG, JPEG, and WebP up to 3 MiB, with dimensions up to 8192 px per side. Extracted tiles are PNG. UploadThing's public CDN serves the saved bytes, so the draft remains private in Convex while the uploaded image is accessible to someone who already has its CDN URL. Keep hosted files that may be referenced by revisions. An interrupted upload can leave an unreferenced CDN file if it finishes before Convex records its result. [UploadThing server SDK](https://docs.uploadthing.com/api-reference/ut-api) · [CDN access](https://docs.uploadthing.com/working-with-files)

Players subscribe to one small live floor query for the time they spend in the hall. The game waits for image decode before swapping, falls back to the bundled floor if the published image fails, and restores the last decoded live floor after the editor detaches.

```sh
pnpm --config.strict-dep-builds=false install --frozen-lockfile
pnpm exec convex dev --once --typecheck enable --tail-logs disable
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine build
pnpm --filter @prehog/engine verify:ds
pnpm verify:ds
pnpm exec tsc --noEmit -p convex
pnpm exec vitest run --config tests/hall-publishing.vitest.config.ts
node --test engine-bridge/*.test.mjs engine/src/*.test.mjs
pnpm exec vp test run src/routes/_authed/personal/-hall/hall.test.ts
node .scratch/engine-publish/live.mjs
```

Run the Convex sync only with the development target selected in `.env.local`. The Chrome fixture expects Google Chrome and the shared app dev server on port 3000. It simulates the authenticated Convex client and CDN. The backend tests use an in-memory Convex database and mock the UploadThing SDK.
