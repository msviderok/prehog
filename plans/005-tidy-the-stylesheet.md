# Plan 005: Each rule stands once, under an honest name

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything under "STOP conditions" occurs, stop and report; do not improvise. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain it.
>
> **Drift check (run first)**: `git diff --stat 88cb0d9..HEAD -- engine/src`
> Changes made by the plans this one depends on are expected. For any other change, compare the "Current state" excerpts with the live code. On a mismatch, STOP.
>
> Line numbers are those of commit `88cb0d9`. Earlier plans move them, so find code by the quoted text.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED
- **Depends on**: plans/004-move-the-screens.md
- **Category**: tech-debt
- **Planned at**: commit `88cb0d9`, 2026-12-28

## Why this matters

`editor.css` defines 21 selectors a second or third time, sometimes 2,000 lines apart, so reading the first rule gives the wrong answer. Image packs are styled by classes that start with `sfx-`. After this plan `ui.css` has the components, `editor.css` has the layout and the canvas, each selector stands once, and gaps and text sizes are tokens.

## Current state

The engine (`engine/`) is a separate Solid 2 app. It renders into a shadow root, so it has its own stylesheet, `engine/src/styles/editor.css`, and not the game's Tailwind. `engine/src/main.tsx` loads that file as text and replaces `:root` with `:host`. Primitives are in `engine/src/components/ui/`; every other `.tsx` file in `engine/src` is a "feature". Files in `engine/` use double quotes, semicolons and 100 columns.

Repeated at the top level of `editor.css` at `88cb0d9`: `.rail`, `.button`, `:host`, `.ed`, `.lo-pin`, `.lo-hog`, `.lo-assets`, `.ins-pic`, `.lo-asset` (3), `.lo-sel`, `.sfx-hcard-foot`, `.sfx-groups` (3), `.sfx-meta`, `.ins`, `.secin`, `.sfx-library`, `.sfx-group`. Plans 002 and 004 have removed some.

`engine/src/layout-overlays.tsx:788` builds a class from a value, which no search finds:

```tsx
<div class={`lo-pline lo-${anchor}`} style={{ top: pct(y()) }}>
```

**Do not rename** these classes; scripts find elements by them: `.ctx`, `.menu`, `.fly`, `.fly-box`, `.lo-canvas`, `.sl-label`, `.track`, `.rscroll`, `.scenery`, `.place-object`, `.parts-panel`, `.street`, `.lo-seek`, `.lo-scene`, `.depth-list`, `.lo-pin`, `.lo-ov`, `.lo-sel`.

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

**In scope**: `engine/src/styles/editor.css`, `engine/src/styles/ui.css`, `engine/src/styles/tokens.css`, and class names in `engine/src/**/*.tsx`.

**Out of scope**: `theme.css`, any behaviour, `src/components/game-ui/engine-tools.css` (plan 006).

## Git workflow

- Work on the current branch, or on `advisor/005-stylesheet` if you were given a clean checkout.
- One commit per step or logical unit, in the style of the log, for example `feat(engine): add ui-sdk skill, SFX Tree browser`.
- Do not push and do not open a pull request unless told to.

One commit per step, so a visual regression can be traced.

## Steps

### Step 1: Merge repeated selectors

For each repeated selector, merge the later declarations into the first rule; the later value wins. If a rule in between has the same specificity, targets the same element and sets the same property, move the merged rule to the later place instead.

Two cases need care:

- `.secin` ends as `display: grid; gap: var(--e-space-4); padding: 10px;`.
- `.ins-pic` ends with `width: 32px; height: 32px;`.

Merge `.sfx-library` and `.sfx-groups` the same way.

**Verify**: this prints nothing:

```sh
node -e '
const css = require("fs").readFileSync("engine/src/styles/editor.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]*;/g, "");
let depth = 0, start = 0; const seen = new Set();
for (let i = 0; i < css.length; i++) {
  if (css[i] === "{" && depth++ === 0) {
    const s = css.slice(start, i).trim().replace(/\s+/g, " ");
    if (!s.startsWith("@")) { if (seen.has(s)) console.log(s); seen.add(s); }
  }
  if (css[i] === "}" && --depth === 0) start = i + 1;
}'
```

### Step 2: Move the components to `ui.css`

Move, without changing them, the rules whose class is written only in `components/ui/*.tsx`: `.seg`, `.select`, `.menu`, `.input`, `kbd`, `.num*`, `.nf`, `.sl*`, `.track*`, `.tip`, `.ctx*`, `.handle`, `.section*`, `.tree*`, `.badge`, `.empty`, `.fly`, `.fly-box`, `.parts*`, `.sfx-hcard*`, with their media queries and keyframes. Keep their order. `ui.css` is imported before `editor.css`, so a rule in `editor.css` that changes one of them still wins.

`.tree-row[data-hover]`, `[data-off]`, `[data-drop]` and `[data-drag]` are set by features through `rowProps`. They move too.

**Verify**: `pnpm --dir engine run verify:ds` → verified, and the command of step 1 also prints nothing for `ui.css`.

### Step 3: Rename

Rename in the CSS and in every `.tsx` file, as whole words:

| Old                        | New              |
| -------------------------- | ---------------- |
| `sfx-groups`               | `pack-list`      |
| `sfx-group`                | `pack-group`     |
| `sfx-subgroups`            | `pack-nested`    |
| `sfx-library`              | `pack-browser`   |
| `sfx-progress`             | `row-progress`   |
| `sfx-playing`              | `row-playing`    |
| `sfx-fill` (keyframes)     | `row-fill`       |
| `sfx-hcard`, `sfx-hcard-*` | `card`, `card-*` |
| `sfx-line`                 | `line`           |
| `sfx-batch`                | `pack-selection` |
| `lo-inline`                | `check`          |
| `lo-asset`, `lo-assets`    | `tile`, `tiles`  |

Do the longer names first. `sfx`, `sfx-list` and `sfx-clip` belong to the sound composer and stay.

In `layout-overlays.tsx`, write the class in full:

```tsx
<div class={anchor === "far" ? "lo-pline lo-far" : "lo-pline lo-near"} style={{ top: pct(y()) }}>
```

If `.lo-far` has no style, use only `lo-pline` for it. In `components/ui/Controls.tsx`, `Check` has `<span class={"lo-glyph " + p.glyph} />`; that stays, since the values in `main.tsx` are full names.

**Verify**: `grep -rnE 'sfx-(group|library|progress|playing|hcard|line|batch|subgroups|fill)|lo-(inline|assets?)\b' engine/src` → no output.

### Step 4: Tokens instead of numbers

In `editor.css` and `ui.css`:

| Before                                                                | After                                                                      |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `gap: 2px` / `4px` / `6px` / `8px` / `10px`                           | `var(--e-space-2)` … `var(--e-space-10)`, each part of a two-value gap too |
| `font-size: 11px`, `10px`, `10.5px`                                   | `var(--e-text-small)`                                                      |
| `font-size: 12px`                                                     | `var(--e-text)`                                                            |
| `opacity: 0.4` on something disabled                                  | `var(--e-disabled)`                                                        |
| `color-mix(in oklch, var(--foreground) 16%, transparent)`             | `var(--e-well)`                                                            |
| `color-mix(in oklch, var(--background) 60%, var(--card))`             | `var(--e-band)`                                                            |
| `color-mix(in oklch, var(--popover), transparent 8%)`                 | `var(--e-glass)`                                                           |
| `color-mix(in oklch, var(--primary), transparent 65%)`                | `var(--e-selected)`                                                        |
| hover fills `var(--muted)` and `var(--accent)` on rows and menu items | `var(--e-hover)`                                                           |

`gap: 0` and `gap: 1px` stay. The font of `kbd`, `.strip-button` and `.tip` becomes `500 var(--e-text-small) / …`, with the line height it has. Rows of menus (`.ctx-item`, `.fly-item`) both get `height: var(--e-row)`. `.check` gets `min-height: var(--e-row)` everywhere, and `.fly-box` gets `gap: var(--e-space-4)`.

`.lo-ov.lo-trig` and `.lo-glyph.lo-enc` set four corner radii each. Use `border-radius: var(--round)`.

**Verify**: `grep -nE '(^|[^-])(gap|font-size): *[^;]*[0-9]px|-(left|right)-radius' engine/src/styles/editor.css engine/src/styles/ui.css | grep -vE 'gap: 1px'` → no output.

### Step 5: Check everything

**Verify**: `pnpm exec vp fmt engine/src`, then `pnpm gate --build` → `All green`.

## Test plan

No new tests; plan 007 turns the checks above into a permanent one. In the running app of this checkout, compare Scene, Sound, Feel, Player, the inspector and `/?engine=components` before and after.

## Done criteria

- [ ] The verification commands of steps 1 to 4 are clean
- [ ] `pnpm gate --build` is green
- [ ] No behaviour changed: in `.tsx` files the diff has only class names

## STOP conditions

- Merging a selector changes which value wins and the plan does not cover it.
- A class in the rename table is used in a `querySelector`, `closest` or `matches` call.

## Maintenance notes

`.lo-*` now means "drawn on the canvas". New classes for panels do not start with it.
