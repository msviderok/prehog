/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor styles. */
import { createMemo, createSignal, For } from "solid-js";
import { Button } from "./components/ui/Button";
import { EditorInput } from "./components/ui/Field";
import { label, searchShortcuts } from "./logic/shortcuts";

export function ShortcutHelp(props: { ref: (node: HTMLDialogElement) => void; reset: () => void }) {
  const [query, setQuery] = createSignal("");
  const groups = createMemo(() => searchShortcuts(query()));
  let dialog!: HTMLDialogElement;
  return (
    <dialog
      class="shortcut-help"
      data-surface="hud"
      aria-labelledby="shortcut-title"
      ref={(node) => {
        dialog = node;
        props.ref(node);
      }}
      onClose={() => setQuery("")}
    >
      <header>
        <h1 id="shortcut-title">Keyboard shortcuts</h1>
        <Button onClick={() => dialog.close()}>Close</Button>
      </header>
      <EditorInput
        autofocus
        class="lo-layer-input"
        aria-label="Search shortcuts"
        placeholder="Search shortcuts"
        value={query()}
        onInput={(event) => setQuery(event.currentTarget.value)}
      />
      <div class="shortcut-results">
        <For each={groups()} fallback={<p>No matching shortcuts</p>}>
          {(group) => (
            <section>
              <h2>{group.task}</h2>
              <For each={group.entries}>
                {([key, title]) => (
                  <div>
                    {title}
                    <kbd>{label(key)}</kbd>
                  </div>
                )}
              </For>
            </section>
          )}
        </For>
      </div>
      <footer>
        <small id="reset-note">
          Clear local preferences for all scenes.
          <br />
          Drafts and published layouts stay unchanged.
        </small>
        <Button
          aria-describedby="reset-note"
          onClick={() => {
            dialog.close();
            props.reset();
          }}
        >
          Reset workspace
        </Button>
      </footer>
    </dialog>
  );
}
