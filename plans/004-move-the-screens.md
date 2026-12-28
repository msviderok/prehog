# Plan 004: Every screen uses the shared components

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If anything under "STOP conditions" occurs, stop and report; do not improvise. When done, update this plan's row in `plans/README.md`, unless a reviewer told you they maintain it.
>
> **Drift check (run first)**: `git diff --stat 88cb0d9..HEAD -- engine/src`
> Changes made by the plans this one depends on are expected. For any other change, compare the "Current state" excerpts with the live code. On a mismatch, STOP.
>
> Line numbers are those of commit `88cb0d9`. Earlier plans move them, so find code by the quoted text.

## Status

- **Priority**: P1
- **Effort**: L
- **Risk**: MED
- **Depends on**: plans/003-shared-components.md
- **Category**: tech-debt
- **Planned at**: commit `88cb0d9`, 2026-12-28

## Why this matters

Plan 003 added one component per pattern. This plan replaces the hand-built versions, so the code an agent copies from is right everywhere. It also fixes two real differences: the sound composer uses browser sliders and number inputs instead of the engine's, and a recipe is deleted with one click although `engine/DESIGN.md` says two.

## Current state

The engine (`engine/`) is a separate Solid 2 app. It renders into a shadow root, so it has its own stylesheet, `engine/src/styles/editor.css`, and not the game's Tailwind. `engine/src/main.tsx` loads that file as text and replaces `:root` with `:host`. Primitives are in `engine/src/components/ui/`; every other `.tsx` file in `engine/src` is a "feature". Files in `engine/` use double quotes, semicolons and 100 columns.

Components from plan 003: `Choices`, `Dialog`, `SearchField`, `TextField`, `TitleField`, `Notice`, `Empty`, `GroupHead`, `Value`, `Badge`, `Kbd`, `Divider`, `TextLink`, `FormRow`, `RowEnd`, `RowAction`, `DeleteAction`.

`engine/src/main.tsx:385-399` finds the search field by its text:

```tsx
'input[type="search"], input[aria-label^="Search" i], input[placeholder^="Search" i]',
```

`engine/src/pack-shelf.tsx:172` has the two-click delete (`requestDelete`, `armed`, `armTimer`). `engine/src/sfx-composer.tsx:404` deletes at once.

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

**In scope**: all `.tsx` files in `engine/src` except the new ones of plan 003; `engine/src/styles/editor.css` and `ui.css` for the rules named below.

**Out of scope**:

- `engine/src/logic/*`, `sfx.ts`, `camera.tsx`, `street.tsx`: no controls in them.
- Anything drawn on the canvas (`.lo-*` boxes, pins, handles, `.place-*`, `.tilt*`, `.depth-line`).
- The art of the scenes.
- Texts, except those named below.

## Git workflow

- Work on the current branch, or on `advisor/004-screens` if you were given a clean checkout.
- One commit per step or logical unit, in the style of the log, for example `feat(engine): add ui-sdk skill, SFX Tree browser`.
- Do not push and do not open a pull request unless told to.

Commit once per step.

## Steps

After each step run `pnpm --dir engine run check` → exit 0.

### Step 1: Dialogs

`credit-question.tsx`: replace the returned JSX. The form keeps the submit, and the button outside of it belongs to it by `form`.

```tsx
  return (
    <Dialog
      title={credit.pack}
      picture={<img src={src} alt="" />}
      aside={<Show when={credit.source}>{(url) => <TextLink href={url()}>Source</TextLink>}</Show>}
      ref={(node) => queueMicrotask(() => node.isConnected && node.showModal())}
      onClose={() => finish(false)}
      footer={
        <>
          <Button variant="ghost" onClick={() => finish(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="credit-form"
            variant="primary"
            disabled={!completeReview(review())}
          >
            Confirm
          </Button>
        </>
      }
    >
      <form
        id="credit-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (confirm(review())) finish(true);
          else setRefused(true);
        }}
      >
        <For each={fields}>
          {([name, label]) => (
            <FormRow label={label}>
              <TextField
                label={label}
                required
                maxlength={8192}
                value={review()[name]}
                change={(value) => {
                  setRefused(false);
                  setReview((before) => ({ ...before, [name]: value }));
                }}
              />
            </FormRow>
          )}
        </For>
      </form>
      <Show when={evidence.length}>
        <details>
          <summary>License text</summary>
          <For each={evidence}>{(text) => <p>{text}</p>}</For>
        </details>
      </Show>
      <Show when={refused()}>
        <Notice tone="error">These rights don't allow using it.</Notice>
      </Show>
    </Dialog>
  );
}
```

`shortcut-help.tsx`: replace everything from `let dialog!` on:

```tsx
  let dialog!: HTMLDialogElement;
  return (
    <Dialog
      title="Shortcuts"
      size="large"
      ref={(node) => {
        dialog = node;
        props.ref(node);
      }}
      onClose={() => setQuery("")}
      footer={
        <Button
          onClick={() => {
            dialog.close();
            props.reset();
          }}
        >
          Reset the sidebar and the view
        </Button>
      }
    >
      <SearchField autofocus label="Search shortcuts" value={query()} change={setQuery} />
      <For each={groups()} fallback={<Empty>Nothing found</Empty>}>
        {(group) => (
          <div>
            <GroupHead name={group.task} />
            <For each={group.entries}>
              {([key, title]) => (
                <div class="shortcut">
                  {title}
                  <Kbd>{label(key)}</Kbd>
                </div>
              )}
            </For>
          </div>
        )}
      </For>
    </Dialog>
  );
}
```

In `editor.css` delete all rules that start with `.credit-question`, `.shortcut-help` and `.shortcut-results`, and add to its layout rules:

```css
.shortcut {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-space-8);
  min-height: var(--e-row);
}
.dialog-body details {
  color: var(--muted-foreground);
}
.dialog-body details p {
  max-height: 120px;
  overflow: auto;
  white-space: pre-wrap;
}
.dialog-body form {
  display: grid;
  gap: var(--e-space-8);
}
```

### Step 2: Search

| File                        | Change                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| `asset-browser.tsx`         | `<SearchField label="Search the library" …>`. Keep what `onValueChange` did in `change`. |
| `components/ImagePacks.tsx` | `<SearchField label="Search itch.io packs" …>`                                           |
| `components/SfxPacks.tsx`   | `<SearchField label="Search the sounds" …>`, and drop the hand-built clear button        |
| `main.tsx`, `focusSearch`   | the selector becomes `"input[data-search]"`                                              |

**Verify**: `grep -rn 'class="input"' engine/src --include='*.tsx' | grep -v components/ui/` → one hit, the recipe name in `sfx-composer.tsx` (step 5).

### Step 3: Choices

Delete `Choices` from `layout-inspector.tsx` and import it from `./components/ui/Choices`. If another file imports it from there, change that import too. Then use it in:

- `depth-view.tsx`: `label="View"`, options `[["colour", "Colour"], ["tilt", "Tilt"]]`, `value={e.depth() ?? undefined}`, `change={e.setDepth}`
- `sfx-composer.tsx`, Gait: options `[["walk", "Walk"], ["run", "Run"]]`; `change` does what `onClick` did
- `placement.tsx`: the snap steps, `label="Step"`, options `[1, 2, 4, 8, 16, 32, 64].map((n) => [n, String(n)] as const)`. Delete `.snap-presets` from the CSS.

Delete `Segments` from `Controls.tsx`. In `editor.css` make all segmented controls 26px high, like the number fields next to them:

```css
.seg {
  display: flex;
  box-sizing: border-box;
  padding: 1px;
  border: 1px solid var(--border);
  background: var(--background);
}
.seg .button {
  flex: 1;
  min-width: 0;
  height: 22px;
  padding: 0 6px;
}
```

Delete the other `.seg` rules: hover, `.seg.fill`, `.ins .seg`, `.bar .seg`, `.depth-top .seg .button`, `.sfx .seg .button`, and `[aria-pressed]` (a pressed button has its fill from `ui.css`). Keep `.depth-top .seg { flex: 1 }`.

### Step 4: Rows

`pack-shelf.tsx`: replace `Trash`, and delete `requestDelete`, `armed` and `armTimer`, also from `onCleanup`. `erase` stays.

```tsx
function Trash(p: { value: string; label: string; usedIn?: readonly string[] }) {
  const known = () => options.usedIn(p.value)
  const used = () => [...(p.usedIn ?? []), ...(known() ?? [])]
  const blocked = () => {
    if (!known()) return 'Not known yet if it is in use'
    if (!used().length) return undefined
    return used().length === 1 ? `Used in: ${used()[0]}` : `Used in ${used().length} places: ${used().join(', ')}`
  }
  return <DeleteAction label={p.label} blocked={blocked()} busy={removing() !== null} run={() => void erase(p.value)} />
}
```

In `pack-shelf.tsx`, `scenery.tsx`, `components/ImagePacks.tsx` and `components/SfxPacks.tsx`:

| Before                                                             | After                                                                                                             |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `<span class="sfx-meta">` and `<span class="tree-marks">`          | `<RowEnd>`                                                                                                        |
| `<span class="sfx-num">`                                           | `<Value>`                                                                                                         |
| `sfx-num sfx-dur` / `sfx-num sfx-size`                             | `<Value width="s">` / `<Value width="m">`                                                                         |
| `Action` with `data-reveal="x"` and `event.stopPropagation()`      | `<RowAction reveal="x">`. It stops the click itself, so `onClick` takes no event. Leave out `variant` and `size`. |
| `<div class="sfx-group-label"><span>…</span><span class="badge">…` | `<GroupHead name count>`                                                                                          |
| `<div class="empty">`                                              | `<Empty>`                                                                                                         |
| `<div role="alert" class="sfx-error">`                             | `<Notice tone="error">`                                                                                           |
| `<img class="sfx-thumb">`                                          | `<img class="tree-thumb">`                                                                                        |

The tooltips and `aria-label`s stay. The `Toggle` that draws collision boxes stays as it is inside its `span`.

In `ui.css`, rename `.sfx-meta` to `.row-end` in the `@container` query. In `Section.tsx`, use `<Value>` for the count and delete `.section-count`, but keep its `margin-left: auto` as `.section-title > .value { margin-left: auto; }`.

All texts for "nothing there" become `Nothing found`. `Loading…` stays.

### Step 5: The sound composer

In `sfx-composer.tsx`:

- Each clip: replace the gain slider and the row with the two number inputs.

```tsx
                <Adjustment
                  label="Gain"
                  min={0}
                  max={200}
                  step={5}
                  unit="%"
                  value={Math.round(clip.gain * 100)}
                  change={(v) => updateClip(clip.id, { gain: v / 100 })}
                  commit={(v) => updateClip(clip.id, { gain: v / 100 })}
                />
                <div class="pair">
                  <NumberField
                    label="In"
                    min={0}
                    max={600}
                    step={0.01}
                    digits={2}
                    unit="s"
                    value={clip.trimStart}
                    commit={(trimStart) => updateClip(clip.id, { trimStart })}
                  />
                  <NumberField
                    label="Out"
                    min={0}
                    max={600}
                    step={0.01}
                    digits={2}
                    unit="s"
                    value={clip.trimEnd}
                    commit={(trimEnd) => updateClip(clip.id, { trimEnd })}
                  />
                </div>
```

- The other four `AudioRange`s become `Adjustment` in the same way, with `step={5} unit="%"`, and the same function for `change` and `commit`.
- Recipe name: `<TextField label="Recipe name" placeholder="Recipe name" …>`.
- Delete recipe: `<DeleteAction label={item.name} busy={!!busy()} run={() => void deleteRecipe(item.name)} />`. It is not in a tree, so it is always visible.
- Remove clip: `<RowAction tip="Remove clip" …>`.
- `Notes`: `<Notice tone="error">` and `<Notice tone="status">`.
- Sources: `<TextLink>` and `<Value>`.
- The wrapper `class="sfx sfx-tray"` becomes `class="sfx tray"`; rename `.sfx-tray` in the CSS.

Delete `AudioRange` from `Controls.tsx`, and `.sfx-range` and `.sfx-clip input[type="number"]` from the CSS. In `editor.css`, `.sl` becomes `grid-template-columns: var(--e-label) minmax(0, 1fr) var(--e-number)`: "Pitch jitter" does not fit in the 62px it has now.

### Step 6: The inspector and the rest

| File                                          | Change                                                                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `layout-inspector.tsx`, `Head`                | `<TitleField label="Name" value={elementName(item())} commit={rename} />`; `rename` takes the text instead of the element |
| `layout-inspector.tsx`, `.ins-note`           | `<Notice>` or `<Notice tone="error">`; the link in it is a `<TextLink>`                                                   |
| `layout-inspector.tsx`, `World`               | `<GroupHead name actions>` instead of `.world-head`                                                                       |
| `layout-inspector.tsx`, `.wide`               | `<FormRow label>`, twice                                                                                                  |
| `layout-inspector.tsx`, `class="secin first"` | `class="secin"`                                                                                                           |
| `layout-overlays.tsx`, `main.tsx`             | `<kbd>` → `<Kbd>`, `<hr />` → `<Divider />`                                                                               |
| `placement.tsx`, Step                         | `<FormRow label="Step">` around a `NumericInput` without `showLabel`                                                      |
| `components/ui/HoverCard.tsx`                 | `<Badge>` and `<TextLink>`                                                                                                |

Delete `EditorInput` from `Field.tsx`.

**Verify**: `grep -rnE '<(button|select|input|textarea|dialog|label|kbd|hr|a|h[1-4])[ >]|<(input|dialog|a|label)$' engine/src --include='*.tsx' | grep -v components/ui/` → no output.

### Step 7: Delete what is left behind

Delete the CSS of classes that no `.tsx` file has any more, among them `.lo-layer-input`, `.ins-name`, `.ins-ttl .ins-name` parts of shared selectors, `.ins-note`, `.world-head`, `.wide`, `.sfx-num`, `.sfx-dur`, `.sfx-size`, `.sfx-meta`, `.sfx-error`, `.sfx-group-label`, `.sfx-thumb`, `.tree-marks`, `.section-count`, `.fly-box hr`, `.sfx-hcard-link`.

**Verify**: this prints nothing but `lo-near`:

```sh
grep -oE '\.[a-z][a-z0-9-]*' engine/src/styles/editor.css engine/src/styles/ui.css -h | sort -u | sed 's/^\.//' \
  | while read -r c; do grep -rqE "(^|[^A-Za-z0-9_-])$c([^A-Za-z0-9_-]|$)" engine/src --include='*.tsx' || echo "$c"; done
```

File endings such as `css` in an `@import` can show up too; ignore those.

**Verify**: `pnpm exec vp fmt engine/src`, then `pnpm gate --build` → `All green`.

## Test plan

Existing tests must pass. Check these in the running app of this checkout, at `/?engine`:

1. `/` focuses the search of the open panel, and Escape leaves it.
2. In Sound, deleting a recipe takes two clicks; after three seconds the first one is forgotten.
3. Dropping an image of a new pack asks for its rights. Enter in a field confirms, Escape and × cancel.
4. Renaming an object in the inspector: Enter keeps the name, Escape brings the old one back.
5. In a panel under 400px, a sound row shows its buttons only on hover or focus. A sound that is in the recipe keeps its check.
6. The Gain and Volume sliders change the preview while it plays.

## Done criteria

- [ ] The greps of steps 6 and 7 are clean
- [ ] `grep -rnE '\b(EditorInput|AudioRange|Segments|requestDelete)\b' engine/src` returns nothing
- [ ] `pnpm gate --build` is green
- [ ] Every point of the list above was checked in the browser, or is reported as not checked

## STOP conditions

- A component of plan 003 lacks something a screen needs. Report what is missing; do not add a class or a one-off copy to the screen.
- A test in `engine/src/logic` fails: nothing in this plan should reach that code.
- `Choices` is used by a file this plan does not name.

## Maintenance notes

- Two packs can now wait for their second click at the same time; before, arming one disarmed the other. Each still forgets it after three seconds.
- Trimming a clip is limited to 600 seconds, the same limit `logic/sfx-recipe.ts:218` has.
