# Plan 002: One button, one size scale, one "on" state

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything under "STOP conditions" occurs, stop and report; do not improvise. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain it.
>
> **Drift check (run first)**: `git diff --stat 88cb0d9..HEAD -- engine/src engine/verify-design-system.mjs`
> Changes made by the plans this one depends on are expected. For any other change, compare the "Current state" excerpts with the live code. On a mismatch, STOP.
>
> Line numbers are those of commit `88cb0d9`. Earlier plans move them, so find code by the quoted text.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED
- **Depends on**: plans/001-remove-dead-ui.md
- **Category**: tech-debt
- **Planned at**: commit `88cb0d9`, 2026-12-28

## Why this matters

`Button` writes inline styles that depend on the exact class name it is given. They override the stylesheet, so a `width` in `editor.css` can silently do nothing. Icon buttons come in six sizes, and "on" looks six different ways. Disabled buttons also keep the hover look. After this plan a button's look comes from two typed props, and the compiler rejects anything else.

Decided by the maintainer:

- Icon buttons are 28px in bars and forms and 24px in headers and rows. The icon is always 14px.
- "On" is always a grey fill with a teal icon. Pause keeps amber.

## Current state

The engine (`engine/`) is a separate Solid 2 app. It renders into a shadow root, so it has its own stylesheet, `engine/src/styles/editor.css`, and not the game's Tailwind. `engine/src/main.tsx` loads that file as text and replaces `:root` with `:host`. Primitives are in `engine/src/components/ui/`; every other `.tsx` file in `engine/src` is a "feature". Files in `engine/` use double quotes, semicolons and 100 columns.

`engine/src/components/ui/Button.tsx:4-25`, the cause:

```tsx
export function Button(props: ButtonProps) {
  const layoutStyle = () =>
    props.class === "sect"
      ? { "justify-content": "flex-start" }
      : props.class === "sw"
        ? { width: "100%", height: "auto", "min-width": "0" }
        : ["lo-asset", "ctx-item"].includes(String(props.class))
          ? { width: "100%", height: props.class === "lo-asset" ? "auto" : undefined }
          : props.class === "cell" || props.class?.toString().startsWith("strip")
            ? { height: "auto" }
            : !props["data-size"] && props.class !== "lo-plain"
              ? { width: "auto" }
              : undefined;
```

The inline styles exist because `@ui-sdk/core/web.css` gives every `[data-slot="button"]` a height of 32px, and a width of 32px when it holds only an icon. That file is in a cascade layer, so any rule outside a layer beats it. `:where(.bare)` below does the same job without inline styles.

Callers pass looks as `class`, `data-variant` and `data-size`, for example `components/SfxPacks.tsx:1129`:

```tsx
class="button sfx-play"
data-variant="ghost"
data-size="icon-sm"
```

`icon-sm` is 24px, but `.sfx-play` then makes it 22px with an 11px icon.

`Button` passes `focusableWhenDisabled`, so a disabled button gets `aria-disabled="true"` and not `disabled`. The CSS uses `:enabled:hover`, which still matches it.

`SelectItem` renders a `div` with `data-slot="select-item"`, `data-highlighted` and `data-selected`. Nothing styles it, and no `--ui-*` token is set, so ui-sdk's own greys and 13px text show.

**Do not rename** these classes. `engine/src/main.tsx` and `engine/src/layout-overlays.tsx` find elements by them: `.ctx`, `.menu`, `.fly`, `.lo-canvas`, `.sl-label`, `.scenery`, `.place-object`, `.parts-panel`, `.street`, `.lo-seek`, `.lo-scene`, `.depth-list`, `.lo-pin`, `.lo-ov`, `.lo-sel`. `Tabs.tsx` needs `.rscroll`, `Flyout.tsx` needs `.fly-box`, `Adjustment.tsx` needs `.track`.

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

**In scope**: `engine/src/styles/tokens.css` and `engine/src/styles/ui.css` (create), `engine/src/styles/editor.css`, `engine/src/components/ui/{Button,Controls,Flyout,Section}.tsx`, `engine/verify-design-system.mjs` (one line), and the callers in step 4.

**Out of scope**:

- `engine/src/styles/theme.css`: the check compares its hash.
- `src/components/game-ui/*`: plan 006.
- `.seg`, `.input`, dialogs and other patterns: plans 003 and 004.

## Git workflow

- Work on the current branch, or on `advisor/002-button` if you were given a clean checkout.
- One commit per step or logical unit, in the style of the log, for example `feat(engine): add ui-sdk skill, SFX Tree browser`.
- Do not push and do not open a pull request unless told to.

## Steps

### Step 1: Add the tokens

Create `engine/src/styles/tokens.css`:

```css
/* Every size, fill and meaning of the engine. `theme.css` has the palette, and stays as it is.
   They start with `--e-` because the game's tools inherit them through a slot, next to Tailwind's own. */
:host {
  /* Heights. A form row is 26px, a control with a text 28px, the same without one 28 or 24px. */
  --e-control: 28px;
  --e-control-small: 24px;
  --e-row: 26px;
  --e-head: 32px;
  --e-icon: 14px;

  --e-text: 0.75rem;
  --e-text-small: 11px;

  /* The only gaps. */
  --e-space-2: 2px;
  --e-space-4: 4px;
  --e-space-6: 6px;
  --e-space-8: 8px;
  --e-space-10: 10px;

  /* The columns of a slider, and the names in a form. */
  --e-label: 76px;
  --e-number: 62px;

  /* States */
  --e-hover: var(--muted);
  --e-on: var(--secondary);
  --e-mark: var(--sidebar-primary);
  --e-selected: color-mix(in oklch, var(--primary), transparent 65%);
  --e-disabled: 0.4;

  /* Grounds */
  --e-band: color-mix(in oklch, var(--background) 60%, var(--card));
  --e-well: color-mix(in oklch, var(--foreground) 16%, transparent);
  --e-glass: color-mix(in oklch, var(--popover), transparent 8%);
  --e-scrim: color-mix(in oklch, var(--background) 65%, transparent);

  /* What ui-sdk draws by itself */
  --ui-background: var(--background);
  --ui-foreground: var(--foreground);
  --ui-muted: var(--accent);
  --ui-muted-foreground: var(--muted-foreground);
  --ui-border: var(--border);
  --ui-input: var(--input);
  --ui-primary: var(--sidebar-primary);
  --ui-primary-foreground: var(--sidebar-primary-foreground);
  --ui-destructive: var(--destructive);
  --ui-ring: var(--e-mark);
  --ui-ring-border: var(--e-mark);
  --ui-overlay: var(--e-scrim);
  --ui-font-size: var(--e-text);
  --ui-font-sans: var(--font-sans);
}
```

In `editor.css`, import it and `ui.css` after `theme.css`:

```css
@import './theme.css';
@import './tokens.css';
@import './ui.css';
```

Move the custom properties of the other `:host` blocks in `editor.css` to the end of the block in `tokens.css`: `--ease-out`, `--obst`, `--trig`, `--edge`, `--hot`, `--halo`, `--selection-ring`, `--hover-ring`, `--selected-ring`, `--round`, `--halt`, `--far`, `--near`. `--halt` is defined twice with the same value; keep one. One `:host` block stays in `editor.css`, with `all`, `display`, `font` and `color`.

**Verify**: `grep -c '^:host' engine/src/styles/editor.css` → `1`.

### Step 2: Add the styles of the primitives

Create `engine/src/styles/ui.css`:

```css
/* What the components in `components/ui` look like. A feature never adds to this file and never restyles
   something from it: it passes a prop. */

.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--e-space-6);
  box-sizing: border-box;
  width: auto;
  min-width: var(--e-control);
  height: var(--e-control);
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--secondary);
  color: var(--foreground);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 120ms ease,
    border-color 120ms ease,
    color 120ms ease,
    transform 100ms var(--ease-out);
}
.button[data-size='small'] {
  min-width: var(--e-control-small);
  height: var(--e-control-small);
  padding: 0 8px;
}
.button[data-size='icon'] {
  width: var(--e-control);
  padding: 0;
}
.button[data-size='icon-sm'] {
  width: var(--e-control-small);
  min-width: var(--e-control-small);
  height: var(--e-control-small);
  padding: 0;
}
.button[data-variant='primary'] {
  border-color: transparent;
  background: var(--primary);
  color: var(--primary-foreground);
}
.button[data-variant='warn'] {
  border-color: color-mix(in oklch, var(--destructive), transparent 50%);
  background: transparent;
  color: var(--destructive);
}
.button[data-variant='ghost'] {
  border-color: transparent;
  background: transparent;
  color: var(--muted-foreground);
}
/* On: the same for every button, whatever it does. */
.button:is([aria-pressed='true'], [data-playing]) {
  background: var(--e-on);
  color: var(--foreground);
}
:is(.button, .strip-button, .fly-item):is([aria-pressed='true'], [data-playing]) svg,
.fly:is([data-pinned], [data-active]) > .strip-button svg {
  color: var(--e-mark);
}
.button[aria-disabled='true'] {
  opacity: var(--e-disabled);
  cursor: default;
}
@media (hover: hover) and (pointer: fine) {
  .button:not([aria-disabled='true']):hover {
    background: color-mix(in oklch, var(--secondary), white 8%);
    color: var(--foreground);
  }
  .button[data-variant='primary']:not([aria-disabled='true']):hover {
    background: color-mix(in oklch, var(--primary), white 10%);
  }
  .button[data-variant='warn']:not([aria-disabled='true']):hover {
    background: color-mix(in oklch, var(--destructive), transparent 85%);
    color: var(--destructive);
  }
}
.button:not([aria-disabled='true']):active {
  transform: scale(0.97);
}

/* A button that is a row, a tile or a pill. ui-sdk's look is taken off, and its own class puts one on. */
:where(.bare) {
  justify-content: flex-start;
  box-sizing: border-box;
  width: auto;
  height: auto;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.menu [data-slot='select-item'] {
  position: relative;
  gap: var(--e-space-8);
  min-height: var(--e-row);
  padding: 0 8px;
  color: var(--foreground);
  font: inherit;
  cursor: pointer;
}
.menu [data-slot='select-item'][data-highlighted] {
  outline: 0;
  background: var(--accent);
}
.menu [data-slot='select-item'][data-selected]::after {
  width: 6px;
  height: 6px;
  margin-left: auto;
  background: var(--e-mark);
  content: '';
}

/* The buttons at the end of a row: see `Reveal`. */
@media (hover: hover) and (pointer: fine) {
  .tree-row:not(:hover, :focus-within) [data-reveal='fade']:not([data-variant='warn']) {
    opacity: 0;
  }
  [data-slot='tree-item']:focus-visible > .tree-row [data-reveal='fade'] {
    opacity: 1;
  }
  .tree-row:not(:hover, :focus-within) [data-reveal='hover']:not([aria-pressed='true']) {
    display: none;
  }
  [data-slot='tree-item']:focus-visible > .tree-row [data-reveal='hover'] {
    display: inline-flex;
  }
  @container (max-width: 400px) {
    .tree-row:has([data-reveal='narrow'], [data-reveal='keep']):not(
        :hover,
        :focus-within,
        :has([data-playing], [data-variant='warn'])
      )
      .sfx-meta
      > :not([data-reveal='keep'][aria-pressed='true']) {
      display: none;
    }
    .tree-row:not(:hover, :focus-within) [data-reveal='fade']:not([data-variant='warn']) {
      display: none;
    }
    [data-slot='tree-item']:focus-visible > .tree-row .sfx-meta > :not(#_) {
      display: inline-flex;
    }
  }
}
```

Then delete from `editor.css`:

- all `.button` rules that are not inside another component, including the second `.button { height: 28px }` and the ones in media queries. Keep `.button` in the `prefers-reduced-motion` query.
- `.tgl` (all), `.ins .tgl`, `.parts-acts > .button`, `.quick-listen` (all), `.tgl.boxes`, `.tgl.off`, `.section-head > .tgl`, `.ins-acts .button` (both), `.ins-acts .lo-danger:hover`
- `.acts .button` (both), `.bar .button` (all except those under `.bar .seg`), `.snap-presets .button[aria-pressed="true"]`
- `.lo-plain` (all, including the rule for `.lo-plain[data-on]` near the end)
- `.sfx-clear`, `.sfx-del`, `.sfx-dl`, `.sfx-loop`, `.sfx-play`, `.sfx-add` (all, including both media queries that hide row buttons and the `@container` query), `.sfx-warn`
- `.sfx-library .sfx-batch > .button:not([data-size="icon-sm"])`
- in the rule `.sfx .button[aria-pressed="true"], .sfx a`, only the first selector

Change in `editor.css`:

- `.section-head`: add `gap: var(--e-space-6);`. The button in it had a margin before.
- `.lo-asset`: add `width: 100%;` to the first rule.
- `.strip-button[aria-pressed="true"], .fly[data-pinned] > .strip-button`: use `background: var(--e-on)`, and add `.fly[data-active] > .strip-button` to the selector.
- Delete `.strip-button[data-panel][aria-pressed="true"]` and the separate rule for `.fly[data-active] > .strip-button`.
- `.fly-item[aria-pressed="true"]`: keep only `background: var(--e-on);`.
- `.strip-button.pause[aria-pressed="true"]` stays amber. Add right after it:

```css
.strip-button.pause[aria-pressed='true'] svg {
  color: inherit;
}
```

- Change `.ed svg` to `.ed svg, .layer svg` and `.ed :focus-visible` to `.ed :focus-visible, .layer :focus-visible`. Tooltips and menus are in `.layer`. Use `var(--e-icon)` for the size.

In `engine/verify-design-system.mjs`, replace the assertion on `.button` in `editor.css` with:

```js
assert.match(read('src/styles/tokens.css'), /--e-control:\s*28px;/)
```

**Verify**: `pnpm --dir engine run verify:ds` → verified.

**Verify**: `grep -nE '\.(tgl|quick-listen|lo-plain|lo-danger|sfx-(clear|del|dl|loop|play|add|warn))\b' engine/src/styles/editor.css` → no output.

### Step 3: Give `Button`, `Action` and `Toggle` their props

Replace `components/ui/Button.tsx`:

```tsx
/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Button as Primitive, type ButtonProps as PrimitiveProps } from '@ui-sdk/solid/button'

export type ButtonVariant = 'secondary' | 'primary' | 'warn' | 'ghost'
/** 28px, 24px, and the same two without a text. */
export type ButtonSize = 'default' | 'small' | 'icon' | 'icon-sm'
type Looks =
  | { variant?: ButtonVariant; size?: ButtonSize; class?: never; style?: never }
  /** A row, a tile or a pill: no look of its own. Its class is in `editor.css`. */
  | { variant: 'bare'; size?: never; class: string; style?: JSX.CSSProperties }
export type ButtonProps = Omit<PrimitiveProps, 'class' | 'style'> & Looks

export function Button(props: ButtonProps) {
  const rest = omit(props, 'variant', 'size', 'class', 'style')
  const bare = () => props.variant === 'bare'
  return (
    <Primitive
      {...rest}
      focusableWhenDisabled
      class={bare() ? 'bare ' + props.class : 'button'}
      style={props.style}
      data-variant={bare() ? undefined : (props.variant ?? 'secondary')}
      data-size={bare() ? undefined : (props.size ?? 'default')}
    />
  )
}
```

In `components/ui/Controls.tsx`: import `omit` from `solid-js`, import `ButtonProps` from `./Button` instead of `@ui-sdk/solid/button`, and replace `Toggle` and the head of `Action`:

```tsx
/** An icon that stays on or off. */
export function Toggle(props: {
  tip: string
  hint?: string
  on: boolean
  change: (on: boolean) => void
  size?: 'icon' | 'icon-sm'
  side?: 'top' | 'left'
  children: JSX.Element
}) {
  return (
    <Action
      side={props.side}
      size={props.size}
      tip={props.tip}
      hint={props.hint}
      aria-pressed={props.on ? 'true' : 'false'}
      onClick={() => props.change(!props.on)}
    >
      {props.children}
    </Action>
  )
}
```

```tsx
export type ActionProps = ButtonProps & {
  tip: string;
  hint?: string;
  forceOpen?: boolean;
  side?: "top" | "left";
};
/** A button with a tooltip. Without a variant and a size it is an icon in a header or a row. */
export function Action(props: ActionProps) {
  const rest = omit(props, "tip", "hint", "forceOpen", "side");
  const looks = () =>
    props.variant === "bare"
      ? {}
      : { variant: props.variant ?? "ghost", size: props.size ?? "icon-sm" };
  const layer = useContext(Layer);
  // the rest of the function stays
```

Inside `Action`, the button gets these spreads. Everything after them stays:

```tsx
<Button
  {...(attrs as object)}
  {...rest}
  {...(looks() as object)}
```

In `ContextMenu`, add `variant="bare"` above `class="ctx-item"`. In `Section.tsx`, add `variant="bare"` above `class="section-title"`.

In `Flyout.tsx`, replace `class={p.class ?? "button"}` and `data-variant="ghost"` with:

```tsx
{...(p.class ? { variant: "bare" as const, class: p.class } : { variant: "ghost" as const })}
```

**Verify**: `pnpm --dir engine run check` now fails, and every error is in a file listed in step 4.

### Step 4: Move the callers

`Action` and `Toggle` default to a 24px ghost icon, so most callers lose attributes. The compiler does not object to a leftover `data-variant` or `data-size`; the grep below finds those.

| File                                  | Change                                                                                                                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `asset-browser.tsx`                   | `lo-asset`: add `variant="bare"`. Both `Action`s: remove `data-variant` and `data-size`.                                                                                                                |
| `align-tools.tsx`                     | All three `Action`s: `size="icon"`.                                                                                                                                                                     |
| `credit-question.tsx`                 | `data-variant` → `variant`, twice.                                                                                                                                                                      |
| `depth-view.tsx`                      | `Action`: remove both attributes. `depth-row`: add `variant="bare"`.                                                                                                                                    |
| `layout-inspector.tsx`                | Delete `const ghost` and every `{...ghost}`. Delete button: remove `class`. `Toggle`: remove `class="link"`. Both layer-order, both gap and all three "Same …" `Action`s: `size="icon"`.                |
| `layout-inspector.tsx`, "In the game" | Remove `class="off"`, use `on={!props.asset.disabled}` and `change={(on) => update({ disabled: !on })}`. Now it is lit while the object is in the game.                                                 |
| `layout-overlays.tsx`                 | `lo-seek`: `variant="bare"`, remove `data-size`. Three `Button`s with `lo-pill`: `variant="bare"`. Retry: `variant="ghost" size="small"`.                                                               |
| `main.tsx`                            | Four `Action`s with `strip-button` and the `fly-item`: `variant="bare"`. `Toggle`: remove `class="quick-listen"`. `Flyout`s stay.                                                                       |
| `object-bar.tsx`                      | Delete `const ghost`; replace each `{...ghost}` with `size="icon"`. Unlock: `variant="ghost"`.                                                                                                          |
| `pack-shelf.tsx`                      | Trash: `variant={ready() ? "warn" : "ghost"} data-reveal="fade"`, without class and size. Download and open page: remove class and both attributes.                                                     |
| `components/ImagePacks.tsx`           | Place button: `data-reveal="keep"`, without class and attributes.                                                                                                                                       |
| `components/SfxPacks.tsx`             | Clear search and clear selection: remove class and attributes. "Add n": `variant="primary" size="small"`. Loop and play: `data-reveal="narrow"`. Add: `data-reveal="keep"`. Keep `data-playing`.        |
| `scenery.tsx`                         | Lock and hide: `data-reveal="hover"`, and `aria-pressed={locked() ? "true" : "false"}` (or `hidden()`) instead of `data-on`. Draw toggle: remove `class="boxes"`.                                       |
| `sfx-composer.tsx`                    | `data-variant` → `variant` on `Button`s; remove it from `Action`s. Save, clear, reset and re-roll: `size="icon"`. Sources: `variant={hasUnknownLicense() ? "warn" : "secondary"}` instead of the class. |
| `components/Components.tsx`           | "Tooltip": `variant="secondary" size="default"`.                                                                                                                                                        |

**Verify**: `pnpm --dir engine run check` → exit 0.

**Verify**: `grep -rnE 'data-(variant|size)=|class="button' engine/src --include='*.tsx' | grep -v components/ui/` → no output.

### Step 5: Check everything

**Verify**: `pnpm exec vp fmt engine/src engine/verify-design-system.mjs`, then `pnpm gate --build` → `All green`.

## Test plan

The compiler is the test for the props. No component test setup exists for the engine, and this plan does not add one.

Look at `/?engine=components` and `/?engine` in the running app of this checkout: a disabled button does not light up under the pointer, lock and hide appear on row hover and stay while on, rows of the depth list fill the list's width with their text at the left, and the dropdown "Code" of an encounter has 12px text and a teal square.

## Done criteria

- [ ] `Button.tsx` sets no style of its own: `grep -c layoutStyle engine/src/components/ui/Button.tsx` → `0`
- [ ] Both greps of steps 2 and 4 return nothing
- [ ] `pnpm gate --build` is green
- [ ] Only in-scope files changed

## STOP conditions

- After step 3, `tsc` reports an error in a file that is not listed in step 4.
- `omit` is not exported by the installed `solid-js` (it is in 2.0.5).
- Something needs `!important` to look right.

## Maintenance notes

- A new look is a new `ButtonVariant`, never a class on a button.
- The strip at the edge keeps 16px icons and 32px buttons. It is navigation, not an icon button.
- `.sfx-meta` in the `@container` query becomes `.row-end` in plan 004.
