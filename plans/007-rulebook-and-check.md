# Plan 007: A rulebook, a complete component page and a check that enforces both

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything under "STOP conditions" occurs, stop and report; do not improvise. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain it.
>
> **Drift check (run first)**: `git diff --stat 88cb0d9..HEAD -- engine AGENTS.md`
> Changes made by the plans this one depends on are expected. For any other change, compare the "Current state" excerpts with the live code. On a mismatch, STOP.
>
> Line numbers are those of commit `88cb0d9`. Earlier plans move them, so find code by the quoted text.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/006-match-the-games-copy.md
- **Category**: dx
- **Planned at**: commit `88cb0d9`, 2026-12-28

## Why this matters

`engine/DESIGN.md` says how the engine behaves, not how to build something in it. It never says when to use `Toggle` or `Check`, 24px or 28px, `Notice` or plain text. Each agent decides that anew. The check, `engine/verify-design-system.mjs`, lets most mistakes through. This plan writes the rules down and makes the machine-checkable ones fail `pnpm gate`. It comes last, because the rules only hold once the screens follow them.

## Current state

The engine (`engine/`) is a separate Solid 2 app. It renders into a shadow root, so it has its own stylesheet, `engine/src/styles/editor.css`, and not the game's Tailwind. `engine/src/main.tsx` loads that file as text and replaces `:root` with `:host`. Primitives are in `engine/src/components/ui/`; every other `.tsx` file in `engine/src` is a "feature". Files in `engine/` use double quotes, semicolons and 100 columns.

`engine/verify-design-system.mjs:22-39` checks hex and function colours, three CSS properties, foreign imports, and `<button>`, `<select>` and `<input>` in features. At `88cb0d9` it accepted `--halt: orange`, `border-top-left-radius: 50%`, a class without a style, `<dialog>`, `<a>`, `<kbd>` and any size.

`engine/design-rules.mjs` (from plan 006) has the functions `featureRules`, `styleRules`, `repeatedSelectors`, `classRules` and `missingFromCatalogue`, with tests. Each returns a list of texts like `asset-browser.tsx:94 <label> is not allowed here, use FormRow or Check`.

`engine/src/components/Components.tsx` is the page `/?engine=components`. `engine/DESIGN.md:3` says "Add each new primitive to `/?engine=components`", but most are missing.

`CLAUDE.md` in the root is a symlink to `AGENTS.md`. Edit `AGENTS.md`, and keep the link.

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

**In scope**: `engine/DESIGN.md`, `engine/verify-design-system.mjs`, `engine/design-rules.mjs` and its test, `engine/src/components/Components.tsx`, one line in `AGENTS.md`. Feature files only to fix what the new check finds.

**Out of scope**: the root `DESIGN.md`, `scripts/verify-design-system.mjs`, `scripts/gate.mjs` (it already runs the engine's check and tests).

## Git workflow

- Work on the current branch, or on `advisor/007-rulebook` if you were given a clean checkout.
- One commit per step or logical unit, in the style of the log, for example `feat(engine): add ui-sdk skill, SFX Tree browser`.
- Do not push and do not open a pull request unless told to.

## Steps

### Step 1: The component page

Replace `engine/src/components/Components.tsx`:

```tsx
/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal, For, Show } from 'solid-js'
import { Copy, Folder, Magnet, Play, Plus, Trash2 } from 'lucide'
import { SfxPacks } from './SfxPacks'
import { Adjustment, NumberField, NumericInput } from './ui/Adjustment'
import { Button, type ButtonSize, type ButtonVariant } from './ui/Button'
import { Choices } from './ui/Choices'
import { Action, Check, ContextMenu, Select, ThumbnailRange, Toggle, icon } from './ui/Controls'
import { Dialog } from './ui/Dialog'
import { RenameInput, SearchField, TextField, TitleField } from './ui/Field'
import { Flyout } from './ui/Flyout'
import { PackHoverCard } from './ui/HoverCard'
import { DeleteAction, RowAction, RowEnd } from './ui/Row'
import { Section } from './ui/Section'
import { Parts } from './ui/Tabs'
import { Badge, Divider, Empty, FormRow, GroupHead, Kbd, Notice, TextLink, Value } from './ui/Text'
import { FileTree, type TreeNode } from './ui/Tree'

const variants: readonly ButtonVariant[] = ['secondary', 'primary', 'warn', 'ghost']
const sizes: readonly ButtonSize[] = ['default', 'small']
const nodes: readonly TreeNode[] = [
  {
    value: 'folder',
    label: 'Folder',
    children: [
      { value: 'one', label: 'One file' },
      { value: 'two', label: 'Another file' },
    ],
  },
]

/** Every component of `components/ui`, for /?engine=components. Look here before building something. */
export function Components() {
  const [part, setPart] = createSignal('buttons')
  const [on, setOn] = createSignal(true)
  const [scale, setScale] = createSignal(1)
  const [x, setX] = createSignal(120)
  const [size, setSize] = createSignal(64)
  const [plane, setPlane] = createSignal('Floor')
  const [text, setText] = createSignal('Red brick')
  const [search, setSearch] = createSignal('brick')
  const [open, setOpen] = createSignal(true)
  const [expanded, setExpanded] = createSignal<string[]>(['folder'])
  const [renaming, setRenaming] = createSignal(false)
  const [at, setAt] = createSignal<{ x: number; y: number } | null>(null)
  let dialog!: HTMLDialogElement
  const none = () => {}
  return (
    <>
      <Parts
        label="Components"
        value={part()}
        change={setPart}
        parts={[
          {
            id: 'buttons',
            name: 'Buttons',
            actions: () => (
              <Toggle tip="Toggle" on={on()} change={setOn}>
                {icon(Magnet)}
              </Toggle>
            ),
            body: () => (
              <div class="secin">
                <For each={sizes}>
                  {(size) => (
                    <div class="acts">
                      <For each={variants}>
                        {(variant) => (
                          <Button variant={variant} size={size}>
                            {variant}
                          </Button>
                        )}
                      </For>
                      <Button size={size} disabled>
                        disabled
                      </Button>
                    </div>
                  )}
                </For>
                <FormRow label="In a form">
                  <div class="acts">
                    <Action size="icon" tip="Copy" hint="⌘C">
                      {icon(Copy)}
                    </Action>
                    <Action size="icon" tip="Not now" disabled>
                      {icon(Copy)}
                    </Action>
                    <Toggle size="icon" tip="On or off" on={on()} change={setOn}>
                      {icon(Magnet)}
                    </Toggle>
                  </div>
                </FormRow>
              </div>
            ),
          },
          {
            id: 'form',
            name: 'Form',
            body: () => (
              <div class="secin">
                <SearchField label="Search the examples" value={search()} change={setSearch} />
                <TextField label="Name" value={text()} change={setText} />
                <TitleField label="Title" value={text()} commit={setText} />
                <FormRow label="Plane">
                  <Select label="Plane" value={plane()} items={['Floor', 'Backdrop']} change={setPlane} />
                </FormRow>
                <Choices
                  label="Plane"
                  value={plane()}
                  options={[
                    ['Floor', 'Floor'],
                    ['Backdrop', 'Backdrop'],
                  ]}
                  change={setPlane}
                />
                <Adjustment
                  label="Scale"
                  min={0.05}
                  max={3}
                  step={0.01}
                  unit="×"
                  reset={1}
                  value={scale()}
                  change={setScale}
                  commit={setScale}
                />
                <div class="pair">
                  <NumberField label="X" min={-999} max={999} reset={0} value={x()} commit={setX} />
                  <NumberField label="Y" min={0} max={0} value={0} commit={none} disabled />
                </div>
                <FormRow label="Step">
                  <NumericInput label="Step" unit="px" min={1} max={64} value={x()} commit={setX} />
                </FormRow>
                <FormRow label="Pictures">
                  <ThumbnailRange size={size()} change={setSize} />
                </FormRow>
                <Check label="Labels" on={on()} change={setOn} />
              </div>
            ),
          },
          {
            id: 'lists',
            name: 'Lists',
            body: () => (
              <>
                <Section name="Section" count={2} state={[open, setOpen]} fit>
                  <FileTree
                    label="Files"
                    nodes={nodes}
                    expanded={expanded()}
                    onExpandedChange={setExpanded}
                    renderIcon={(node) => node.children && icon(Folder)}
                    renderLabel={(node) => (
                      <Show
                        when={renaming() && node.value === 'one'}
                        fallback={
                          <PackHoverCard title={node.label} description="More about it">
                            {node.label}
                          </PackHoverCard>
                        }
                      >
                        <RenameInput value={node.label} close={() => setRenaming(false)} />
                      </Show>
                    )}
                    renderMeta={(node) => (
                      <Show when={!node.children}>
                        <RowEnd>
                          <Value width="s">0:04</Value>
                          <RowAction reveal="narrow" tip="Play" onClick={none}>
                            {icon(Play)}
                          </RowAction>
                          <RowAction reveal="keep" tip="Rename" onClick={() => setRenaming(true)}>
                            {icon(Plus)}
                          </RowAction>
                          <DeleteAction label={node.label} run={none} />
                        </RowEnd>
                      </Show>
                    )}
                  />
                </Section>
                <div class="secin">
                  <GroupHead name="Group" count={0} />
                  <Empty>Nothing found</Empty>
                </div>
              </>
            ),
          },
          {
            id: 'text',
            name: 'Text',
            body: () => (
              <div class="secin">
                <Notice>Something to know</Notice>
                <Notice tone="status">Saving…</Notice>
                <Notice tone="error">Could not save it.</Notice>
                <Divider />
                <div class="acts">
                  <Badge>CC0</Badge>
                  <Kbd>Esc</Kbd>
                  <TextLink href="https://itch.io">itch.io</TextLink>
                </div>
              </div>
            ),
          },
          {
            id: 'popups',
            name: 'Popups',
            body: () => (
              <div class="secin">
                <Button onClick={(event: MouseEvent) => setAt({ x: event.clientX, y: event.clientY })}>
                  Context menu
                </Button>
                <Button onClick={() => dialog.showModal()}>Dialog</Button>
                <Flyout label="Options" side="bottom" trigger="Fly-out">
                  <Check label="On" on={on()} change={setOn} />
                </Flyout>
              </div>
            ),
          },
          { id: 'sounds', name: 'Sounds', body: () => <SfxPacks /> },
        ]}
      />
      <Dialog
        title="Dialog"
        ref={(node) => (dialog = node)}
        onClose={none}
        footer={
          <>
            <Button variant="ghost" onClick={() => dialog.close()}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => dialog.close()}>
              Confirm
            </Button>
          </>
        }
      >
        <TextField label="Name" value={text()} change={setText} />
      </Dialog>
      <ContextMenu
        label="Example"
        at={at()}
        close={() => setAt(null)}
        entries={[
          { heading: 'Under the pointer' },
          { label: 'Picked', checked: true, run: none },
          'line',
          { label: 'Duplicate', icon: Copy, hint: '⌘D', run: none },
          { label: 'Not now', disabled: true, run: none },
          { label: 'Delete', icon: Trash2, hint: '⌫', danger: true, run: none },
        ]}
      />
    </>
  )
}
```

**Verify**: `pnpm --dir engine run check` → exit 0.

### Step 2: The rulebook

In `engine/DESIGN.md`, insert this between the first paragraph and the list of behaviours, and give that list the heading `## How it behaves`:

````markdown
## Building UI

Follow this and two people who build the same thing get the same result. `pnpm --dir engine run verify:ds` checks most of it. Every component is on `/?engine=components`.

### Which component

| You need                                  | Use                                                          | From `components/ui/` |
| ----------------------------------------- | ------------------------------------------------------------ | --------------------- |
| An action with a text                     | `Button`                                                     | `Button`              |
| An action with only an icon               | `Action`, always with a `tip`                                | `Controls`            |
| An icon that stays on or off              | `Toggle`                                                     | `Controls`            |
| On or off, with a text                    | `Check`                                                      | `Controls`            |
| One of up to seven short choices          | `Choices`                                                    | `Choices`             |
| One of many, or of long names             | `Select`                                                     | `Controls`            |
| A number with a useful range              | `Adjustment`                                                 | `Adjustment`          |
| A number without one, or two side by side | `NumberField`                                                | `Adjustment`          |
| A line of text                            | `TextField`                                                  | `Field`               |
| A search                                  | `SearchField`, first in its panel                            | `Field`               |
| A name that is also a title               | `TitleField`                                                 | `Field`               |
| A name next to any other control          | `FormRow`                                                    | `Text`                |
| Anything with levels                      | `FileTree`                                                   | `Tree`                |
| The end of a row                          | `RowEnd` with `Value`, then `RowAction`, then `DeleteAction` | `Row`, `Text`         |
| Deleting                                  | `DeleteAction`, never another button                         | `Row`                 |
| A part of a panel that closes             | `Section`                                                    | `Section`             |
| A part that does not                      | `GroupHead`                                                  | `Text`                |
| Parts of a panel, one at a time           | `Parts`                                                      | `Tabs`                |
| An error, a status or a remark            | `Notice` with `tone`                                         | `Text`                |
| A list with nothing in it                 | `Empty`: "Nothing found" or "Loading…"                       | `Text`                |
| A key, a licence, a link, a line          | `Kbd`, `Badge`, `TextLink`, `Divider`                        | `Text`                |
| Options next to a button                  | `Flyout`                                                     | `Flyout`              |
| Actions at the pointer                    | `ContextMenu`                                                | `Controls`            |
| A question over everything                | `Dialog`                                                     | `Dialog`              |

Nothing fits? Add a primitive to `components/ui`, its styles to `ui.css`, an example to `Components.tsx` and a line to this table. Do not build it in the feature.

### Buttons

- `variant`: `primary` is the one thing a panel or a dialog is for, at most once. `warn` is dangerous or needs a second click. `ghost` is every icon, and Cancel. `secondary` is everything else, and the default of `Button`.
- `size`: 24px (`icon-sm`, the default of `Action` and `Toggle`) in headers and rows; 28px (`icon`) in bars and forms. With a text 28px, and `small` (24px) only next to 24px icons.
- On is `aria-pressed`: a grey fill and a teal icon. Nothing else, and amber only for pause.
- `variant="bare"` with a class is for rows, tiles and pills. Its look goes into `editor.css`.

### Numbers

- Heights: header 32px, control 28px, form row, list row and menu row 26px, small control 24px. Icons 14px; only the strip has 16px.
- Text: `--e-text` (12px), and `--e-text-small` (11px) for values, badges, keys and names on the canvas. Weight 500, titles 600, sentences 400.
- Gaps: `--e-space-2` between icon buttons, `-4` between the rows of a form, `-6` between an icon and its text, `-8` between a name and its control. A panel's padding is 10px.
- Colours, grounds and states come from `theme.css` and `tokens.css`. `theme.css` is the preset and does not change.

### Layout classes

A feature arranges components with these: `secin` (the body of a part), `pair` (two next to each other), `nums` (two numbers with a link between), `acts` (icon buttons), `rscroll` (the list that scrolls). It restyles no component.

### Words

- Tooltips and buttons: a verb and what it acts on, first letter capital, no full stop. `aria-label` adds the name when there are several: "Delete Red brick".
- Leaving is "Close", emptying is "Clear …", going back to defaults is "Reset …". Deleting a file is "Delete", taking something out of a list is "Remove …".
- `hint` shows the key.

### An example

```tsx
<Section name="Bricks" count={bricks().length} state={open}>
  <div class="secin">
    <SearchField label="Search the bricks" value={search()} change={setSearch} />
    <FormRow label="Colour">
      <Select label="Colour" value={colour()} items={colours} change={setColour} />
    </FormRow>
    <Adjustment label="Size" min={10} max={200} step={5} unit="%" value={size()} change={preview} commit={save} />
    <Show when={error()}>{(text) => <Notice tone="error">{text()}</Notice>}</Show>
    <Button variant="primary" onClick={place}>
      Place
    </Button>
  </div>
</Section>
```
````

In the same file:

- Change "What the game puts into a panel is built from `src/components/game-ui/EngineToolsUi.tsx`, which copies the engine's controls. Change both together." to end with "`verify:ds` compares them."

In `AGENTS.md`, change "UI intent: `DESIGN.md` (`engine/DESIGN.md` for `engine/`)." to "UI intent: `DESIGN.md`. For `engine/`, read "Building UI" in `engine/DESIGN.md` before writing any UI." and keep the rest of that line.

**Verify**: `readlink CLAUDE.md` → `AGENTS.md`.

**Verify**: every component in the table exists:

```sh
grep -oE '`[A-Z][A-Za-z]+`' engine/DESIGN.md | tr -d '`' | sort -u \
  | while read -r c; do grep -rqE "export function $c\b" engine/src/components/ui || echo "$c"; done
```

It may print names that are not components, like the files `Controls`, `Field`, `Row`, `Text`, `Tabs`, `Tree`, and `Escape`. Any other name is a mistake in the table.

### Step 3: The check

In `engine/verify-design-system.mjs`, import all functions from `./design-rules.mjs` and add before the final `console.log`:

```js
const files = readdirSync(join(import.meta.dirname, 'src'), { recursive: true })
const load = (names) => names.map((name) => [name, read(join('src', name))])
const scripts = load(files.filter((name) => name.endsWith('.tsx')))
const styles = load(['styles/tokens.css', 'styles/ui.css', 'styles/editor.css'])
const primitives = scripts.filter(([name]) => name.startsWith('components/ui/'))
const features = scripts.filter(([name]) => !name.startsWith('components/ui/'))
/** Not a control to choose: `Check` draws the first one, the panel has the second at its edge. */
const hidden = ['Checkbox', 'RailHandle']
/** Hooks for scripts, without a style. */
const hooks = /"place-object" has no style/

const problems = [
  ...features.flatMap(([name, source]) => featureRules(name, source)),
  ...styles.flatMap(([name, source]) => [...styleRules(name, source), ...repeatedSelectors(name, source)]),
  ...classRules(styles, scripts).filter((text) => !hooks.test(text)),
  ...missingFromCatalogue(primitives, read('src/components/Components.tsx'), hidden),
]
assert.equal(problems.length, 0, 'See engine/DESIGN.md, Building UI:\n' + problems.join('\n'))
```

Remove the older check for `<(button|select|input)\b` and `@ui-sdk/solid` in features; `featureRules` includes it. Keep the theme hash, the colour check and the check for foreign imports.

**Verify**: `pnpm --dir engine run verify:ds`. If it lists problems, fix them in the features or styles with the rulebook. Do not weaken a rule and do not add exceptions beyond `hidden` and `hooks`.

### Step 4: See it fail

Try each of these, run `verify:ds`, see it fail with a message that names the replacement, and undo it:

1. `<kbd>x</kbd>` in `scenery.tsx`
2. `gap: 7px;` in `editor.css`
3. `class="nope"` in `scenery.tsx`
4. A new `export function Extra() { return null; }` in `components/ui/Text.tsx`

**Verify**: `git diff --stat` afterwards shows none of the four.

### Step 5: Check everything

**Verify**: `pnpm exec vp fmt engine AGENTS.md`, then `pnpm gate --build` → `All green`.

## Test plan

`engine/design-rules.test.mjs` already covers each rule. If step 3 shows a false alarm, add a test for that case first and then fix the rule.

To test the rulebook itself, give a small model only this task, in a throwaway checkout: "Add a tab Notes to the Sound panel of the engine, with a search, a list with nothing in it and a button to add a note." It passes if `verify:ds` is green and it used `Parts`, `SearchField`, `Empty` and `Button`.

## Done criteria

- [ ] `verify:ds` runs all six functions and passes
- [ ] All four trials of step 4 failed as described
- [ ] `readlink CLAUDE.md` prints `AGENTS.md`
- [ ] `pnpm gate --build` is green

## STOP conditions

- Step 3 lists more than about 15 problems: an earlier plan was not finished. Report the list.
- A rule can only pass with an exception that is not in this plan.

## Maintenance notes

- A new rule goes into `design-rules.mjs` with a test, and into `engine/DESIGN.md` in words.
- The check can't judge which component fits, wording, or paddings. Look at those in a review.
