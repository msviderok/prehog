/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createSignal, For, Show } from "solid-js";
import { Copy, Folder, Magnet, Play, Plus, Trash2 } from "lucide";
import { SfxPacks } from "./SfxPacks";
import { Adjustment, NumberField, NumericInput } from "./ui/Adjustment";
import { Button, type ButtonSize, type ButtonVariant } from "./ui/Button";
import { Choices } from "./ui/Choices";
import { Action, Check, ContextMenu, Select, ThumbnailRange, Toggle, icon } from "./ui/Controls";
import { Dialog } from "./ui/Dialog";
import { Fader } from "./ui/Fader";
import { AddField, RenameInput, SearchField, TextField, TitleField } from "./ui/Field";
import { Flyout } from "./ui/Flyout";
import { PackHoverCard } from "./ui/HoverCard";
import { CopyAction, DeleteAction, RowAction, RowEnd } from "./ui/Row";
import { Section } from "./ui/Section";
import { Parts } from "./ui/Tabs";
import { Badge, Divider, Empty, FormRow, GroupHead, Kbd, Notice, TextLink, Value } from "./ui/Text";
import { FileTree, type TreeNode } from "./ui/Tree";

const variants: readonly ButtonVariant[] = ["secondary", "primary", "warn", "ghost"];
const sizes: readonly ButtonSize[] = ["default", "small"];
const nodes: readonly TreeNode[] = [
  {
    value: "folder",
    label: "Folder",
    children: [
      { value: "one", label: "One file" },
      { value: "two", label: "Another file" },
    ],
  },
];

/** Every component of `components/ui`, for /?engine=components. Look here before building something. */
export function Components() {
  const [part, setPart] = createSignal("buttons");
  const [on, setOn] = createSignal(true);
  const [scale, setScale] = createSignal(1);
  const [gain, setGain] = createSignal(100);
  const [x, setX] = createSignal(120);
  const [size, setSize] = createSignal(64);
  const [plane, setPlane] = createSignal("Floor");
  const [text, setText] = createSignal("Red brick");
  const [search, setSearch] = createSignal("brick");
  const [open, setOpen] = createSignal(true);
  const [expanded, setExpanded] = createSignal<string[]>(["folder"]);
  const [renaming, setRenaming] = createSignal(false);
  const [at, setAt] = createSignal<{ x: number; y: number } | null>(null);
  let dialog!: HTMLDialogElement;
  const none = () => {};
  return (
    <>
      <Parts
        label="Components"
        value={part()}
        change={setPart}
        parts={[
          {
            id: "buttons",
            name: "Buttons",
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
            id: "form",
            name: "Form",
            body: () => (
              <div class="secin">
                <SearchField label="Search the examples" value={search()} change={setSearch} />
                <TextField label="Name" value={text()} change={setText} />
                <AddField what="brick" add={setText} />
                <TitleField label="Title" value={text()} commit={setText} />
                <FormRow label="Plane">
                  <Select
                    label="Plane"
                    value={plane()}
                    items={["Floor", "Backdrop"]}
                    change={setPlane}
                  />
                </FormRow>
                <Choices
                  label="Plane"
                  value={plane()}
                  options={[
                    ["Floor", "Floor"],
                    ["Backdrop", "Backdrop"],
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
                <FormRow label="Gain">
                  <Fader
                    label="Gain"
                    min={0}
                    max={200}
                    step={5}
                    unit="%"
                    value={gain()}
                    reset={100}
                    change={setGain}
                  />
                </FormRow>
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
            id: "lists",
            name: "Lists",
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
                        when={renaming() && node.value === "one"}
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
                          <CopyAction
                            what="id"
                            label={node.label}
                            text={node.value}
                            reveal="hover"
                          />
                          <DeleteAction label={node.label} run={none} />
                        </RowEnd>
                      </Show>
                    )}
                  />
                </Section>
                <div class="secin">
                  <GroupHead name="Group" count={0} />
                  <Empty because="none" />
                  <Empty because="search" />
                </div>
              </>
            ),
          },
          {
            id: "text",
            name: "Text",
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
            id: "popups",
            name: "Popups",
            body: () => (
              <div class="secin">
                <Button
                  onClick={(event: MouseEvent) => setAt({ x: event.clientX, y: event.clientY })}
                >
                  Context menu
                </Button>
                <Button onClick={() => dialog.showModal()}>Dialog</Button>
                <Flyout label="Options" side="bottom" trigger="Fly-out">
                  <Check label="On" on={on()} change={setOn} />
                </Flyout>
              </div>
            ),
          },
          { id: "sounds", name: "Sounds", body: () => <SfxPacks /> },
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
          { heading: "Under the pointer" },
          { label: "Picked", checked: true, run: none },
          "line",
          { label: "Duplicate", icon: Copy, hint: "⌘D", run: none },
          { label: "Not now", disabled: true, run: none },
          { label: "Delete", icon: Trash2, hint: "⌫", danger: true, run: none },
        ]}
      />
    </>
  );
}
