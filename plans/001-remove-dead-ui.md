# Plan 001: Remove the UI nobody renders

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything under "STOP conditions" occurs, stop and report; do not improvise. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain it.
>
> **Drift check (run first)**: `git diff --stat 88cb0d9..HEAD -- engine/src`
> Changes made by the plans this one depends on are expected. For any other change, compare the "Current state" excerpts with the live code. On a mismatch, STOP.
>
> Line numbers are those of commit `88cb0d9`. Earlier plans move them, so find code by the quoted text.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `88cb0d9`, 2026-12-28

## Why this matters

An agent that looks for an example finds two screens (675 lines) that nothing imports. They use classes with no CSS and components no live screen uses. Copying from them produces broken UI. Removing them first also makes every later plan smaller.

## Current state

The engine (`engine/`) is a separate Solid 2 app. It renders into a shadow root, so it has its own stylesheet, `engine/src/styles/editor.css`, and not the game's Tailwind. `engine/src/main.tsx` loads that file as text and replaces `:root` with `:host`. Primitives are in `engine/src/components/ui/`; every other `.tsx` file in `engine/src` is a "feature". Files in `engine/` use double quotes, semicolons and 100 columns.

- `engine/src/asset-detail.tsx` (543 lines): exports a "Tiles & credits" screen. Nothing imports it.
- `engine/src/virtual-library.tsx` (132 lines): nothing imports it.
- `engine/src/library-geometry.ts` and `engine/src/library-geometry.test.mjs`: used only by `virtual-library.tsx`.
- `engine/src/components/ui/Field.tsx:5-45`: `Field` and `Filter`, used only by `asset-detail.tsx`.
- `engine/src/components/ui/Controls.tsx:28`: `export { ScrollArea } from "@ui-sdk/solid/scroll-area";`, used nowhere.
- `engine/src/styles/editor.css`: `.grid`, `.sw` (all rules), `.credit`, `.credit b`, `.lo-meta`, and `.menu button` (all rules) match nothing.

**Trap:** the class `asset-detail` is alive. `engine/src/asset-browser.tsx:137` uses it for the bar under the library. Keep all `.asset-detail` CSS.

## Commands you will need

| Purpose                                     | Command                                                            | Expected on success                  |
| ------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------ |
| Install (only if `node_modules` is missing) | `pnpm install --frozen-lockfile`                                   | exit 0                               |
| Engine types                                | `pnpm --dir engine run check`                                      | exit 0, no output from `tsc`         |
| Engine design check                         | `pnpm --dir engine run verify:ds`                                  | `Prehog Engine · b5de5C2ni verified` |
| Engine tests                                | `node --test 'engine/**/*.test.mjs' 'engine-bridge/**/*.test.mjs'` | `fail 0`                             |
| Format                                      | `pnpm exec vp fmt <changed files>`                                 | exit 0                               |
| Everything                                  | `pnpm gate --build`                                                | `All green`                          |

Run every command from the repository root. Use `pnpm exec` or `pnpm dlx`, never `npx`.

## Scope

**In scope**: the files named above, and `plans/README.md`.

**Out of scope**:

- `engine/src/library.tsx`: its `selectedAsset`, `parentAsset` and `useTile` lose their last caller, but they are data code, not UI.
- `engine/src/logic/library-filter.ts` and `engine/src/logic/attribution.ts`: used only by their tests, also not UI.
- `.lo-near` in `editor.css`: it looks unused, but `layout-overlays.tsx:788` builds it from `lo-${anchor}`.

## Git workflow

- Work on the current branch, or on `advisor/001-dead-ui` if you were given a clean checkout.
- One commit per step or logical unit, in the style of the log, for example `feat(engine): add ui-sdk skill, SFX Tree browser`.
- Do not push and do not open a pull request unless told to.

## Steps

### Step 1: Confirm the files are dead

**Verify**: `grep -rnE 'from "[^"]*/(asset-detail|virtual-library)' engine engine-bridge src scripts --include='*.ts' --include='*.tsx' --include='*.mjs'` → no output.

**Verify**: `grep -rln 'library-geometry' engine/src` → exactly `virtual-library.tsx` and `library-geometry.test.mjs`.

### Step 2: Delete them

Delete `asset-detail.tsx`, `virtual-library.tsx`, `library-geometry.ts` and `library-geometry.test.mjs` from `engine/src/`.

Remove `Field` and `Filter` from `components/ui/Field.tsx`, and the import of `Input` if it is then unused. Keep `EditorInput` and `RenameInput`. Remove the `ScrollArea` export from `components/ui/Controls.tsx`.

**Verify**: `pnpm --dir engine run check` → exit 0.

### Step 3: Delete the CSS that matches nothing

In `editor.css` delete these rules, also where they stand inside a media query:
`.grid`, `.sw`, `.sw img`, `.sw[aria-pressed="true"]`, `.sw[data-preview]`, `.sw:focus-visible`, `.sw:hover`, `.credit`, `.credit b`, `.lo-meta`, `.menu button`, `.menu button[aria-selected="true"]::after`, `.menu button:hover, .menu button:focus-visible`.

Delete the rule `.lo-canvas[data-peek] .lo-frame > :not(.revision-overlay)`: nothing sets `data-peek`.

Keep `.menu` itself and `@keyframes pop`. Remove a media query that is empty afterwards.

**Verify**: `grep -nE '\.(sw|grid|credit|lo-meta|revision-overlay)( |\[|:|,|\{)|\.menu button' engine/src/styles/editor.css` → no output. `.credit-question` stays.

### Step 4: Check everything

**Verify**: `pnpm gate --build` → `All green`.

## Test plan

No new tests. The deleted test covered only deleted code. All other engine tests must still pass.

## Done criteria

- [ ] The four files do not exist
- [ ] `grep -rnE '\b(Filter|ScrollArea)\b' engine/src --include='*.tsx'` returns nothing
- [ ] `pnpm gate --build` is green
- [ ] Only in-scope files changed (`git status`)

## STOP conditions

- Step 1 finds an importer.
- Removing something breaks the types of a file that is not in this plan.

## Maintenance notes

If picking tiles comes back, build it from the primitives of plan 003, not from the deleted file.
