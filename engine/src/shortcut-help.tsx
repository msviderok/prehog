/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor styles. */
import { createMemo, createSignal, For } from "solid-js";
import { Button } from "./components/ui/Button";
import { Dialog } from "./components/ui/Dialog";
import { SearchField } from "./components/ui/Field";
import { Empty, GroupHead, Kbd } from "./components/ui/Text";
import { label, searchShortcuts } from "./logic/shortcuts";

export function ShortcutHelp(props: { ref: (node: HTMLDialogElement) => void; reset: () => void }) {
  const [query, setQuery] = createSignal("");
  const groups = createMemo(() => searchShortcuts(query()));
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
      <For each={groups()} fallback={<Empty because="search" />}>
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
