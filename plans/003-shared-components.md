# Plan 003: A component for every pattern that repeats

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything under "STOP conditions" occurs, stop and report; do not improvise. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain it.
>
> **Drift check (run first)**: `git diff --stat 88cb0d9..HEAD -- engine/src/components/ui engine/src/styles`
> Changes made by the plans this one depends on are expected. For any other change, compare the "Current state" excerpts with the live code. On a mismatch, STOP.
>
> Line numbers are those of commit `88cb0d9`. Earlier plans move them, so find code by the quoted text.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/002-button-tokens-states.md
- **Category**: tech-debt
- **Planned at**: commit `88cb0d9`, 2026-12-28

## Why this matters

Features build the same things by hand: four search fields, two dialogs, four kinds of error text, three group headers, three ways to show a count. An agent that needs a search field has to pick one to copy. This plan only adds the components and their styles. Plan 004 moves the screens to them, so nothing on screen changes here.

## Current state

The engine (`engine/`) is a separate Solid 2 app. It renders into a shadow root, so it has its own stylesheet, `engine/src/styles/editor.css`, and not the game's Tailwind. `engine/src/main.tsx` loads that file as text and replaces `:root` with `:host`. Primitives are in `engine/src/components/ui/`; every other `.tsx` file in `engine/src` is a "feature". Files in `engine/` use double quotes, semicolons and 100 columns.

Examples of what is repeated:

- Search: `asset-browser.tsx:94`, `components/ImagePacks.tsx:187` and `components/SfxPacks.tsx:899` use `<label class="input">{icon(Search)}<Input …/></label>`; only the last one can be cleared. `shortcut-help.tsx:26` uses `<EditorInput class="lo-layer-input">`.
- Errors: `.sfx-error`, `.ins-note[data-alert]`, `<p role="alert">` in `credit-question.tsx:77`, and `<small role="status">` in `sfx-composer.tsx:375`.
- Headers of a group: `.sfx-group-label`, `.world-head`, `h2` in `shortcut-help.tsx:38`. Counts: `.section-count`, `.badge`, `.sfx-num`.
- Links: three `<a target="_blank">` with different `rel` and colours.
- `Choices` exists, but in `layout-inspector.tsx:123`, so `depth-view.tsx`, `sfx-composer.tsx` and `placement.tsx` build theirs by hand.

Conventions: one short `/** */` line per component that says what it is for, props typed inline, `class` names in full. `components/ui/Section.tsx` is a good example. Every file starts with the same `oxlint-disable` comment.

`Row.tsx` below keeps the rule of `engine/DESIGN.md`: "Deleting takes two clicks on the same trash button, within three seconds."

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

**In scope**: `engine/src/components/ui/{Choices,Dialog,Text,Row}.tsx` (create), `engine/src/components/ui/Field.tsx`, `engine/src/styles/ui.css`.

**Out of scope**: every feature file, `layout-inspector.tsx` with its own `Choices` included. Do not remove `EditorInput`, `Segments` or `AudioRange` yet.

## Git workflow

- Work on the current branch, or on `advisor/003-components` if you were given a clean checkout.
- One commit per step or logical unit, in the style of the log, for example `feat(engine): add ui-sdk skill, SFX Tree browser`.
- Do not push and do not open a pull request unless told to.

## Steps

### Step 1: `Choices.tsx`

```tsx
/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { For } from 'solid-js'
import { SegmentedControl } from '@ui-sdk/solid/segmented-control'
import { Button } from './Button'

/** One of a few, all of them in sight. More than seven, or long names: `Select`. */
export function Choices<T extends string | number>(p: {
  label: string
  value: T | undefined
  options: readonly (readonly [value: T, name: string])[]
  change: (value: T) => void
}) {
  return (
    <SegmentedControl class="seg" role="group" aria-label={p.label} value={String(p.value ?? '')}>
      <For each={p.options}>
        {([value, name]) => (
          <Button
            variant="ghost"
            size="small"
            aria-pressed={value === p.value ? 'true' : 'false'}
            onClick={() => p.change(value)}
          >
            {name}
          </Button>
        )}
      </For>
    </SegmentedControl>
  )
}
```

### Step 2: `Text.tsx`

```tsx
/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { Show, type ParentProps } from 'solid-js'
import type { JSX } from '@solidjs/web'

/** One line about what is above or below it. An error is read out at once, a status when there is time. */
export function Notice(p: ParentProps<{ tone?: 'info' | 'status' | 'error'; icon?: JSX.Element }>) {
  const role = () => (p.tone === 'error' ? 'alert' : p.tone === 'status' ? 'status' : undefined)
  return (
    <p class="notice" data-tone={p.tone ?? 'info'} role={role()}>
      {p.icon}
      <span>{p.children}</span>
    </p>
  )
}
/** Instead of a list with nothing in it. */
export function Empty(p: ParentProps) {
  return <div class="empty">{p.children}</div>
}
/** The name over a part of a list or a form that does not close. One that closes is a `Section`. */
export function GroupHead(p: { name: string; count?: number; actions?: JSX.Element }) {
  return (
    <div class="group-head">
      <span>{p.name}</span>
      <Show when={p.count !== undefined}>
        <Value>{p.count}</Value>
      </Show>
      {p.actions}
    </div>
  )
}
/** A number or a word at the end of a row. With a width they stand under each other. */
export function Value(p: ParentProps<{ width?: 's' | 'm' }>) {
  return (
    <span class="value" data-width={p.width}>
      {p.children}
    </span>
  )
}
export function Badge(p: ParentProps) {
  return <span class="badge">{p.children}</span>
}
export function Kbd(p: ParentProps) {
  return <kbd>{p.children}</kbd>
}
export function Divider() {
  return <hr class="divider" />
}
/** A page outside of the game, in its own tab. */
export function TextLink(p: ParentProps<{ href: string }>) {
  return (
    <a class="link" href={p.href} target="_blank" rel="noopener noreferrer">
      {p.children}
    </a>
  )
}
/** A name and its control, side by side. */
export function FormRow(p: ParentProps<{ label: string }>) {
  return (
    <div class="form-row">
      <span aria-hidden="true">{p.label}</span>
      {p.children}
    </div>
  )
}
```

### Step 3: `Row.tsx`

```tsx
/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal, omit, onCleanup, type ParentProps } from 'solid-js'
import { Trash2 } from 'lucide'
import { Action, icon, type ActionProps } from './Controls'

/**
 * When a button at the end of a row is there. It always is without one.
 * - `narrow`: in a narrow panel only with the pointer or the focus on the row
 * - `keep`: the same, but it stays while it is on
 * - `hover`: with the pointer or the focus on the row, or while it is on
 * - `fade`: the same as `hover`, and it keeps its place
 */
export type Reveal = 'narrow' | 'keep' | 'hover' | 'fade'
type RowActionProps = Omit<ActionProps, 'variant' | 'size' | 'class' | 'style' | 'onClick'> & {
  reveal?: Reveal
  armed?: boolean
  onClick: () => void
}

/** What stands at the end of a row: values first, then its buttons. */
export function RowEnd(p: ParentProps) {
  return <span class="row-end">{p.children}</span>
}
/** A button in a row. The row does not hear the click. */
export function RowAction(props: RowActionProps) {
  const rest = omit(props, 'reveal', 'armed', 'onClick')
  return (
    <Action
      {...rest}
      variant={props.armed ? 'warn' : 'ghost'}
      size="icon-sm"
      data-reveal={props.reveal}
      onClick={(event: MouseEvent) => {
        event.stopPropagation()
        props.onClick()
      }}
    />
  )
}
/** Deleting takes two clicks within three seconds. */
export function DeleteAction(p: {
  label: string
  /** Why it can't be deleted. */
  blocked?: string
  busy?: boolean
  run: () => void
}) {
  const [armed, setArmed] = createSignal(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))
  function press() {
    if (p.blocked || p.busy) return
    clearTimeout(timer)
    if (armed()) {
      setArmed(false)
      p.run()
      return
    }
    setArmed(true)
    timer = setTimeout(() => setArmed(false), 3000)
  }
  const ready = () => armed() && !p.blocked
  return (
    <RowAction
      reveal="fade"
      armed={ready()}
      forceOpen={ready()}
      tip={p.blocked ?? (ready() ? 'Click again to delete' : 'Delete')}
      aria-label={`${ready() ? 'Confirm delete' : 'Delete'} ${p.label}`}
      disabled={!!p.blocked || p.busy}
      onClick={press}
    >
      {icon(Trash2)}
    </RowAction>
  )
}
```

### Step 4: `Dialog.tsx`

```tsx
/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createUniqueId, Show, type ParentProps } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { X } from 'lucide'
import { Action, icon } from './Controls'

/** A question or a page over everything. The browser keeps the focus in it and closes it with Escape. */
export function Dialog(
  p: ParentProps<{
    title: string
    /** A large one keeps its height and scrolls. */
    size?: 'small' | 'large'
    /** Before the title. */
    picture?: JSX.Element
    /** After the title. */
    aside?: JSX.Element
    /** What it ends with, the main button last. */
    footer?: JSX.Element
    ref: (node: HTMLDialogElement) => void
    onClose: () => void
  }>,
) {
  const id = createUniqueId()
  let dialog!: HTMLDialogElement
  return (
    <dialog
      class="dialog"
      data-size={p.size ?? 'small'}
      aria-labelledby={id}
      ref={(node) => {
        dialog = node
        p.ref(node)
      }}
      onClose={() => p.onClose()}
    >
      <div class="dialog-head">
        {p.picture}
        <h2 id={id}>{p.title}</h2>
        {p.aside}
        <Action tip="Close" hint="Esc" onClick={() => dialog.close()}>
          {icon(X)}
        </Action>
      </div>
      <div class="dialog-body">{p.children}</div>
      <Show when={p.footer}>
        <div class="dialog-foot">{p.footer}</div>
      </Show>
    </dialog>
  )
}
```

It is a native `<dialog>` on purpose. `main.tsx` looks for `dialog[open]` to give the keyboard to it.

### Step 5: Fields

Add to `components/ui/Field.tsx`, above `RenameInput`:

```tsx
/** A line of text. */
export function TextField(props: {
  label: string
  value: string
  change: (value: string) => void
  placeholder?: string
  required?: boolean
  maxlength?: number
}) {
  return (
    <label class="input">
      <Input
        aria-label={props.label}
        placeholder={props.placeholder}
        required={props.required}
        maxlength={props.maxlength}
        value={props.value}
        onValueChange={(value) => props.change(value)}
      />
    </label>
  )
}

/** The search of a list. The `/` key finds it by `data-search`. */
export function SearchField(props: {
  /** What is searched, like "Search the library". On screen it is only "Search". */
  label: string
  value: string
  change: (value: string) => void
  autofocus?: boolean
}) {
  return (
    <label class="input">
      {icon(Search)}
      <Input
        data-search=""
        aria-label={props.label}
        placeholder="Search"
        autofocus={props.autofocus}
        value={props.value}
        onValueChange={(value) => props.change(value)}
      />
      <Show when={props.value}>
        <Action tip="Clear search" onClick={() => props.change('')}>
          {icon(X)}
        </Action>
      </Show>
    </label>
  )
}

/** A name that looks like a title until it is edited. Enter or leaving keeps it, Escape does not. */
export function TitleField(props: { label: string; value: string; commit: (value: string) => void }) {
  return (
    <input
      class="title-field"
      aria-label={props.label}
      maxlength={100}
      value={props.value}
      onBlur={(event) => props.commit(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return
        event.stopPropagation()
        if (event.key === 'Escape') event.currentTarget.value = props.value
        event.currentTarget.blur()
      }}
    />
  )
}
```

with these imports (keep the ones `EditorInput` needs):

```tsx
import { Show } from 'solid-js'
import { Search, X } from 'lucide'
import { Input } from '@ui-sdk/solid/input'
import { Action, icon } from './Controls'
```

**Verify**: `pnpm --dir engine run check` → exit 0.

### Step 6: Styles

Append to `engine/src/styles/ui.css`:

```css
/* Text fields. The rules of .input are in editor.css until plan 005. */
.title-field {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  height: 20px;
  padding: 0 4px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--foreground);
  font: inherit;
  font-weight: 600;
  text-overflow: ellipsis;
}
.title-field:hover {
  border-color: var(--input);
}
.title-field:focus {
  outline: 0;
  border-color: var(--e-mark);
  background: var(--background);
}

.form-row {
  display: flex;
  align-items: center;
  gap: var(--e-space-8);
  min-height: var(--e-control);
}
.form-row > span:first-child {
  flex: none;
  min-width: var(--e-label);
  color: var(--muted-foreground);
}
.form-row > :last-child {
  flex: 1;
  min-width: 0;
}
.form-row > .acts {
  justify-content: flex-end;
}

.notice {
  display: flex;
  align-items: center;
  gap: var(--e-space-6);
  margin: 0;
  padding: 4px 10px;
  color: var(--muted-foreground);
  font-weight: 400;
  overflow-wrap: anywhere;
}
.notice[data-tone='error'] {
  color: var(--destructive);
}
:is(.secin, .dialog-body, .tray) > .notice {
  padding-inline: 0;
}
.link {
  display: inline-flex;
  align-items: center;
  gap: var(--e-space-4);
  color: var(--e-mark);
}
.divider {
  width: 100%;
  margin: 2px 0;
  border: 0;
  border-top: 1px solid var(--border);
}
.group-head {
  display: flex;
  align-items: center;
  gap: var(--e-space-6);
  min-height: var(--e-control-small);
  color: var(--muted-foreground);
  font-size: var(--e-text-small);
  font-weight: 600;
}
.group-head > .button:first-of-type {
  margin-left: auto;
}
.value {
  color: var(--muted-foreground);
  font-size: var(--e-text-small);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.value[data-width] {
  text-align: right;
}
.value[data-width='s'] {
  min-width: 34px;
}
.value[data-width='m'] {
  min-width: 42px;
}
.row-end {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: var(--e-space-2);
}

.dialog {
  box-sizing: border-box;
  width: 340px;
  max-width: 90vw;
  max-height: 85vh;
  margin: auto;
  padding: 0;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--foreground);
  font: inherit;
  pointer-events: auto;
  overscroll-behavior: contain;
}
.dialog[data-size='large'] {
  width: 460px;
  height: min(550px, 85vh);
}
.dialog[open] {
  display: flex;
  flex-direction: column;
}
.dialog::backdrop {
  background: var(--e-scrim);
}
.dialog-head {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--e-space-8);
  min-height: 40px;
  padding: 0 6px 0 10px;
  border-bottom: 1px solid var(--border);
}
.dialog-head h2 {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font: inherit;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dialog-head img {
  width: var(--e-control);
  height: var(--e-control);
  object-fit: contain;
}
.dialog-body {
  display: grid;
  flex: 1;
  align-content: start;
  gap: var(--e-space-8);
  min-height: 0;
  padding: 10px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.dialog-foot {
  display: flex;
  flex: none;
  justify-content: flex-end;
  gap: var(--e-space-6);
  padding: 10px;
  border-top: 1px solid var(--border);
}
```

**Verify**: `pnpm exec vp fmt engine/src`, then `pnpm gate --build` → `All green`.

## Test plan

No component test setup exists for the engine. The types are checked here, and plan 007 puts every component on `/?engine=components`.

## Done criteria

- [ ] `grep -hE '^export function [A-Z]' engine/src/components/ui/{Choices,Dialog,Text,Row,Field}.tsx | wc -l` → `19` (with `EditorInput`)
- [ ] `git diff --name-only` lists no file outside `components/ui`, `styles/ui.css` and `plans/`
- [ ] `pnpm gate --build` is green

## STOP conditions

- `tsc` rejects one of the snippets after `vp fmt`. They were compiled against `solid-js` 2.0.5 and `@ui-sdk/solid` 0.1.0-beta.25, so a version has changed.
- An import cycle breaks the build (`Field.tsx` imports `Controls.tsx`; `Controls.tsx` must not import `Field.tsx`).

## Maintenance notes

- Before adding a component, look in `Text.tsx` and `Row.tsx`. A second component for the same job is what this plan removes.
- `ContextMenu` in `Controls.tsx` is hand-built, although ui-sdk has a menu. It works and `main.tsx` depends on its events, so replacing it is left out.
