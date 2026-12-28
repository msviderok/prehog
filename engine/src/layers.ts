import { createMemo, createSignal } from "solid-js";
import type { AssetElement, Layout } from "../../engine-bridge/layout-types";
import type { LayoutHost } from "../../engine-bridge/layout";
import { layerBox, enclosing } from "./logic/selection";
import { existingIds, remember, readPreference } from "./logic/workspace";
type Flag = "hidden" | "locked";
type Flags = Record<Flag, string[]>;
type Item = Layout["elements"][number];
export function createLayers(
  host: LayoutHost,
  scene: () => string,
  elements: () => Item[],
  select: (id: string | null, group?: string[]) => void,
) {
  const [ids, setIds] = createSignal<string[]>([]);
  const key = () => "layers." + scene();
  const [version, refresh] = createSignal(0);
  const initial = createMemo(() => {
    version();
    return readPreference(key());
  });
  const flags = createMemo<Flags>(() => {
    const valid = new Set(elements().map((a) => a.id));
    return {
      hidden: existingIds(initial()?.hidden, valid),
      locked: existingIds(initial()?.locked, valid),
    };
  });
  const eligible = (id: string) => !flags().locked.includes(id) && !flags().hidden.includes(id);
  const assets = createMemo(() => elements().filter((a) => a.kind === "asset"));
  const selected = createMemo(() => {
    const byId = new Map(assets().map((a) => [a.id, a]));
    return ids().flatMap((id) => byId.get(id) ?? []);
  });
  const images = new Map(host.images().map((i) => [JSON.stringify([i.routeId, i.name]), i]));
  const image = (a: AssetElement) => images.get(JSON.stringify([a.routeId, a.asset]));
  const boxes = createMemo(() =>
    selected().map((a) =>
      layerBox(a, a.upload ?? image(a) ?? { width: 1, height: 1 }, host.dimensions()),
    ),
  );
  const bounds = () => {
    const b = enclosing(boxes());
    if (!b) return null;
    const f = host.frame();
    return new DOMRect(
      f.left + (b.x * f.width) / 100,
      f.top + (b.y * f.height) / 100,
      (b.width * f.width) / 100,
      (b.height * f.height) / 100,
    );
  };
  function choose(next: string[]) {
    const valid = new Set(
      assets()
        .filter((a) => eligible(a.id))
        .map((a) => a.id),
    );
    const unique = [...new Set(next)].filter((id) => valid.has(id));
    chooseAdded(unique);
  }
  // New copies may not be visible in the reactive assets memo until the next flush.
  function chooseAdded(next: string[]) {
    select(next.at(-1) ?? null, next);
  }
  function pick(id: string, extend = false) {
    if (!eligible(id)) return;
    if (!extend || !assets().some((a) => a.id === id)) return select(id);
    choose(ids().includes(id) ? ids().filter((x) => x !== id) : [...ids(), id]);
  }
  /** For all of them at once. A second write would not know about the first yet. */
  function mark(which: readonly string[], flag: Flag, on: boolean) {
    const state = { ...flags() };
    const rest = state[flag].filter((id) => !which.includes(id));
    state[flag] = on ? [...rest, ...which] : rest;
    remember(key(), state);
    refresh((v) => v + 1);
    if (on && ids().some((id) => which.includes(id)))
      choose(ids().filter((id) => !which.includes(id)));
  }
  const toggle = (id: string, flag: Flag) => mark([id], flag, !flags()[flag].includes(id));
  return {
    reset() {
      setIds([]);
      refresh((v) => v + 1);
    },
    ids,
    setIds,
    assets,
    selected,
    choose,
    chooseAdded,
    pick,
    toggle,
    mark,
    eligible,
    flags,
    image,
    boxes,
    bounds,
  };
}
