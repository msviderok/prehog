/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import type { Scrolls } from "../../logic/workspace";
import type { JSX } from "@solidjs/web";
import { Tabs as Root, TabsList, TabsPanel, TabsTab } from "@ui-sdk/solid/tabs";

export type Part = {
  id: string;
  name: string;
  body: () => JSX.Element;
  /** What the whole part can do, at the end of the row. */
  actions?: () => JSX.Element;
  /** Only there while it is shown. The others stay as they were left. */
  brief?: boolean;
};
/** The parts of a panel, one at a time. A single part has only its name. */
export function Parts(p: {
  label: string;
  parts: readonly Part[];
  /** The first one, if there is no such part. */
  value: string | undefined;
  change: (id: string) => void;
  /** Whether the panel is on screen. */
  active?: boolean;
  /** Where each part was scrolled to, under the label of the panel. */
  scrolls?: Scrolls;
}) {
  const shown = () => p.parts.find((part) => part.id === p.value) ?? p.parts[0]!;
  const active = () => p.active !== false;
  const [visited, setVisited] = createSignal<readonly string[]>([]);
  const there = (part: Part) =>
    (active() && shown().id === part.id) || (!part.brief && visited().includes(part.id));
  let root!: HTMLElement;
  /** What scrolls in a part: its lists, or all of it. */
  const scrollers = (id: string) => {
    const panel = root.querySelector<HTMLElement>(`[data-part="${id}"]`);
    const lists = [...(panel?.querySelectorAll<HTMLElement>(".rscroll") ?? [])];
    return lists.length || !panel ? lists : [panel];
  };
  const key = (id: string, index: number) => p.label + "/" + id + (index ? "/" + index : "");
  let settle: AbortController | undefined;
  /** What is in it can still be loading, so it is tried until it fits or somebody takes over. */
  function restore(id: string) {
    settle?.abort();
    const wanted = () =>
      scrollers(id).map((node, i) => ({ node, top: p.scrolls?.read(key(id, i)) ?? 0 }));
    const controller = (settle = new AbortController());
    const until = Date.now() + 5000;
    const stop = () => controller.abort();
    for (const type of ["wheel", "pointerdown", "keydown", "touchmove"])
      root.addEventListener(type, stop, { signal: controller.signal, passive: true });
    const step = () => {
      if (controller.signal.aborted) return;
      let there = true;
      for (const { node, top } of wanted()) {
        if (Math.abs(node.scrollTop - top) < 2) continue;
        node.scrollTop = top;
        there &&= Math.abs(node.scrollTop - top) < 2;
      }
      if (there || Date.now() > until) return stop();
      requestAnimationFrame(step);
    };
    step();
  }
  createEffect(
    () => (active() ? shown().id : null),
    (id) => {
      settle?.abort();
      if (!id) return;
      setVisited((all) => (all.includes(id) ? all : [...all, id]));
      restore(id);
    },
  );
  onCleanup(() => settle?.abort());
  return (
    <Root
      class="parts"
      ref={(node: HTMLElement) => {
        root = node;
        node.addEventListener(
          "scroll",
          (event) => {
            const id = shown().id;
            const node = event.target as HTMLElement;
            if (!active() || (settle && !settle.signal.aborted)) return;
            const index = scrollers(id).indexOf(node);
            if (index >= 0 && node.clientHeight) p.scrolls?.write(key(id, index), node.scrollTop);
          },
          { capture: true, passive: true },
        );
      }}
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
          <TabsPanel class="parts-panel" value={part().id} data-part={part().id} keepMounted>
            <Show when={there(part())}>{part().body()}</Show>
          </TabsPanel>
        )}
      </For>
    </Root>
  );
}
