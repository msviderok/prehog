# Prehog Engine

Uses shadcn preset `b5de5C2ni` (Mira, neutral dark, teal, Geist, zero radius, translucent menus). Adapt registry markup to `@ui-sdk/solid` in `src/components/ui`; never install React registry components directly. Add each new primitive to `/?engine=components`.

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
| The same where there is no room for one   | `Fader`, up to five in a line, or `quiet` in a row           | `Fader`               |
| A number without one, or two side by side | `NumberField`                                                | `Adjustment`          |
| A line of text                            | `TextField`                                                  | `Field`               |
| Adding something with a name to a list    | `AddField`                                                   | `Field`               |
| A search                                  | `SearchField`, first in its panel                            | `Field`               |
| A name that is also a title               | `TitleField`                                                 | `Field`               |
| A name next to any other control          | `FormRow`                                                    | `Text`                |
| A list of things, with levels or without  | `FileTree`                                                   | `Tree`                |
| The end of a row                          | `RowEnd` with `Value`, then `RowAction`, then `DeleteAction` | `Row`, `Text`         |
| Deleting                                  | `DeleteAction`, never another button                         | `Row`                 |
| Copying something of a row                | `CopyAction`, which also shows that it worked                | `Row`                 |
| A part of a panel that closes             | `Section`                                                    | `Section`             |
| A part that does not                      | `GroupHead`                                                  | `Text`                |
| Parts of a panel, one at a time           | `Parts`                                                      | `Tabs`                |
| An error, a status or a remark            | `Notice` with `tone`                                         | `Text`                |
| A list with nothing in it                 | `Empty`, and why it is empty. It has the words.              | `Text`                |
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

A feature arranges components with these: `secin` (the body of a part), `pair` (two next to each other; two numbers get the same width), `nums` (two numbers with a link between), `acts` (icon buttons), `line` (a field and what belongs to it), `rscroll list` (the rows, scrolling). It restyles no component: no new rule may name a class of `ui.css` or a `data-` attribute of a component.

### What goes where

- A new part of a panel is the last one, and so is a new section.
- A panel with a list: `secin` with `SearchField`, then `AddField`, then other options. Under it, not in it, a `div` with `rscroll list`, and in that the `FileTree` or `Empty`.
- A new item is the last of its list. Only what says "recent" is sorted the other way.
- The end of a row: `Value`, then the buttons in the order they were added, a new one last. Only `DeleteAction` is always after it.
- A button for a whole section or list is the last thing in it: in a `secin` of its own under the list, and the `Notice` about how it went right under the button. It needs no CSS.
- The bar next to an object: numbers, a divider (`<i />`), then the buttons. A new one goes right before Duplicate and Lock, which are always last.
- A question in a `Dialog`: the title is the question, and under it one `Notice` says what changes and what stays. Cancel has the focus unless there are fields, and the button that does it is last and says what it does, like Reset.

### Buttons in a row

They are there all the time unless they have a `reveal`:

| `reveal` | When it shows                                                              |
| -------- | -------------------------------------------------------------------------- |
| `hover`  | With the pointer or the focus on the row, or while it is on. The usual one |
| `narrow` | The same, but only in a narrow panel. For what a row is for, like Play     |
| `keep`   | Like `narrow`, and it stays while it is on                                 |

`DeleteAction` does this by itself. Never write CSS for it.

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
    <Adjustment
      label="Size"
      min={10}
      max={200}
      step={5}
      unit="%"
      value={size()}
      change={preview}
      commit={save}
    />
    <Show when={error()}>{(text) => <Notice tone="error">{text()}</Notice>}</Show>
    <Button variant="primary" onClick={place}>
      Place
    </Button>
  </div>
</Section>
```

A part with a list:

```tsx
<>
  <div class="secin">
    <SearchField label="Search the bricks" value={search()} change={setSearch} />
    <AddField what="brick" add={add} />
  </div>
  <div class="rscroll list">
    <Show when={found().length} fallback={<Empty because={bricks().length ? "search" : "none"} />}>
      <FileTree
        label="Bricks"
        nodes={found()}
        expanded={[]}
        onExpandedChange={() => {}}
        renderMeta={(node) => (
          <RowEnd>
            <CopyAction what="id" label={node.label} text={node.value} reveal="hover" />
            <DeleteAction label={node.label} run={() => remove(node.value)} />
          </RowEnd>
        )}
      />
    </Show>
  </div>
</>
```

## How it behaves

- The only thing that is always there is a strip of icons on the right. An icon opens its panel, one at a time, and closes it again (`]`): Scene, Sound, Feel, Player. The engine opens with the panel it was closed with, and closing it for a moment also keeps the selection and its settings. The labels under the icons can be switched off in Show.
- Scene is one list of sections, from the ground up: Floor and perspective, Scenery, Library, itch.io. Each opens and closes; the lists that are open share the height and scroll on their own.
- Everything with levels is the same tree (`FileTree`): scenery, sounds, packs. Rows are told apart by their value, so one that changes keeps its place and the focus. A click on a branch opens it; the controls of a row are at its end.
- Scenery lists an object that blocks the way twice: under Floor for the picture, under Collisions for its box. Cmd-click adds, Shift-click takes a range, F2 renames, and rows of Backdrop are dragged into order.
- The library has a search and a size, nothing else, and goes on as it is scrolled. What is placed stands on the floor; its settings put it on the backdrop.
- The open tab has the ground of its panel and a teal line on top; the others lie behind it.
- Every other panel has the same row of tabs and shows one part at a time; it opens on the part it was left on, exactly as it was: open folders, search, scroll and drafts stay, also after a reload. A new tool becomes a tab of the panel it belongs to: never a section to unfold, and never a panel for leftovers.
- At the foot of the strip: Pause, Walk, Snap, Screen, Show, Exit. Snap, Screen and Show open their options on hover, and a click keeps them open. Show has everything that can be drawn over the canvas.
- A panel appears only for something to work on: the sound composer is a tray under the library, there from the first `+` until it is empty. It has a ground of its own, and asks for a name only when something is saved or baked.
- One click selects an object and shows a bar next to it, with only what is changed most. A double click opens its settings (Transform, Look, Collision), and they then follow the selection. The same goes for a row in Scenery, and the list stays. Clicking something locked offers nothing but Unlock.
- Depth, from the bar or from Show, is one view for what covers what and for what blocks the way. Colour tints the real scene from blue (far) to amber (near), with a line where each object is passed; Tilt pulls it apart into sheets. An object has one depth, for the picture and for the hedgehog; the list, the lines and the bar all change that number.
- The panel resizes, snaps shut and fits a 900px window.
- No explanations on screen. A label, a number or an icon says it, or a tooltip does.
- The game keeps running while the engine is open. Pause (`F8`) freezes everything in it, with an amber ring and a Resume button; panning and editing still work.
- The canvas is a board: Main on top, the other scenes under their doors. The player's scene is live, the rest are still and dimmed. Clicking one makes it active; the player stays put.
- Opening the engine over the game moves nothing: the canvas starts with the picture that was there, and the strip, the panel and the street lie over it. Neither does opening or closing a panel. After a reload the canvas is where it was left.
- The canvas never follows the player. A pointer at the edge shows where they are; going through a door glides there.
- WASD walks and `` ` `` switches it to moving the canvas. Space jumps, Space + drag pans. Arrows move the selection 1px (Shift: a grid step), and walk when nothing is selected.
- Desktop, Tablet and Phone replace the board with the game as a player gets it, controls included. Nothing can be selected there, and the view is remembered, so the Screen button is lit and has its name.
- Every change is saved live at once. No drafts, no Publish. One undo history covers all scenes and survives a reload.
- `B` draws collision boxes of their own, one per drag, until Escape. A ring in their color and a pill say so: a mode is always visible on the canvas, not only on its button. `H` draws the one that belongs to the selected floor asset; the depth view has the same handles. A click on the asset beside the box, or Escape, goes back.
- Feel, Player, Mix and the readouts are rendered by the game (`EngineTools.tsx`) into `<slot name="tool">` and `<slot name="readouts">`, so they use the game's Tailwind with the engine's tokens.
- The hedgehog's phone (`P`) is the game's real one. The keyboard is the phone's only while the focus is on it.
- Sounds in a folder drop what all their names start with; the full name is the title. In a narrow panel a row shows its controls on hover or focus. Closing a folder stops what plays in it.
- Packs from itch.io work the same for images and sounds (`pack-shelf.tsx`): Downloaded and Available, with sizes, a button or the reason there is none, and progress in the row. An image pack with several files opens to show them. Images are dragged from their row onto the canvas.
- Deleting takes two clicks on the same trash button, within three seconds. A file, a folder or a whole pack can go, but not while anything in it is in use: by the game, by a recipe or in any scene. The button then says where. An image that is in no scene anymore is free again. A pack that can't be imported shows its size, the reason and a link instead of a download.
- Sections alternate between two grounds (`--band`), each under a 32px header with its name, its count and the tools that belong to it.
- What the game puts into a panel is built from `src/components/game-ui/EngineToolsUi.tsx`, which copies the engine's controls. `verify:ds` compares them.
- Muting is for the game. What is played on purpose in the engine is always heard, and stops when its panel is left.
- Teal marks selection and the active scene; amber marks pause.
- Positions and sizes are in scene pixels.
- Escape: cancel gesture → close popup or phone → leave mode → deselect (never closes the engine; Shift+Enter does, and opens it). While the game has a dialog or a prompt open, it is the game's.
- Keyboard-initiated actions never animate; reduced motion drops movement.
