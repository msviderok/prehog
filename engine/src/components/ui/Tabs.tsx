/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Tabs as Root, TabsList, TabsPanel, TabsTab } from "@ui-sdk/solid/tabs";

export type Part = {
  id: string;
  name: string;
  body: () => JSX.Element;
  /** What the whole part can do, at the end of the row. */
  actions?: () => JSX.Element;
};
/** The parts of a panel, one at a time. A single part has only its name. */
export function Parts(p: {
  label: string;
  parts: readonly Part[];
  /** The first one, if there is no such part. */
  value: string | undefined;
  change: (id: string) => void;
}) {
  const shown = () => p.parts.find((part) => part.id === p.value) ?? p.parts[0]!;
  return (
    <Root
      class="parts"
      value={shown().id}
      onValueChange={(id) => {
        if (id) p.change(id);
      }}
    >
      <div class="parts-row">
        <Show when={p.parts.length > 1} fallback={<b class="parts-name">{shown().name}</b>}>
          <TabsList class="parts-list" aria-label={p.label}>
            <For each={p.parts} keyed={(part) => part.id}>
              {(part) => (
                <TabsTab class="parts-tab" value={part().id}>
                  {part().name}
                </TabsTab>
              )}
            </For>
          </TabsList>
        </Show>
        <div class="parts-acts">{shown().actions?.()}</div>
      </div>
      <For each={p.parts} keyed={(part) => part.id}>
        {(part) => (
          <TabsPanel class="parts-panel" value={part().id}>
            <Show when={shown().id === part().id}>{part().body()}</Show>
          </TabsPanel>
        )}
      </For>
    </Root>
  );
}
