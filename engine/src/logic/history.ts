import type {
  AssetElement,
  EncounterElement,
  LayoutKey,
  ObstacleElement,
  Snapshot,
} from "../../../engine-bridge/layout-types";
import type { WorldSettings } from "../../../engine-bridge/world-settings";
import { validateSnapshot } from "../../../engine-bridge/layout-types.ts";
import { equal } from "../../../engine-bridge/revision.ts";

type Element = AssetElement | EncounterElement | ObstacleElement;
type Pair<T> = readonly [before: T, after: T];
export type Direction = "undo" | "redo";
/** Only what changed, so it still fits when something else in the scene is different by now. */
export type Step = {
  key: LayoutKey;
  elements: Record<string, Pair<Element | null>>;
  order?: Pair<string[]>;
  fields: Record<string, Pair<unknown>>;
};
export type WorldStep = {
  kind: "world";
  before: WorldSettings;
  after: WorldSettings;
};
export type HistoryEntry = Step | WorldStep;

const storageKey = "prehog.engine.history.v1";
const limit = 200;
const elementsOf = (snapshot: Snapshot) => ("scene" in snapshot ? snapshot.elements : []);

export function stepBetween(key: LayoutKey, before: Snapshot, after: Snapshot): Step | null {
  const step: Step = { key, elements: {}, fields: {} };
  const names = "scene" in after ? ["floor", "spawn"] : ["far", "near"];
  for (const name of names) {
    const value = (side: Snapshot) => (side as unknown as Record<string, unknown>)[name];
    const pair = [value(before), value(after)] as const;
    if (!equal(pair[0], pair[1])) step.fields[name] = pair;
  }
  const old = new Map(elementsOf(before).map((item) => [item.id, item]));
  const current = new Map(elementsOf(after).map((item) => [item.id, item]));
  for (const id of new Set([...old.keys(), ...current.keys()])) {
    const pair = [old.get(id) ?? null, current.get(id) ?? null] as const;
    if (!equal(pair[0], pair[1])) step.elements[id] = pair;
  }
  if (!equal([...old.keys()], [...current.keys()]))
    step.order = [[...old.keys()], [...current.keys()]];
  return step.order || Object.keys(step.elements).length || Object.keys(step.fields).length
    ? step
    : null;
}

/** null when the scene is no longer what the step left behind. */
export function takeStep(snapshot: Snapshot, step: Step, direction: Direction): Snapshot | null {
  const [from, to] = direction === "undo" ? ([1, 0] as const) : ([0, 1] as const);
  const next: Record<string, unknown> = { ...snapshot };
  for (const [name, pair] of Object.entries(step.fields)) {
    if (!equal(next[name], pair[from])) return null;
    next[name] = pair[to];
  }
  if ("scene" in snapshot) {
    const items = new Map(snapshot.elements.map((item) => [item.id, item]));
    if (step.order && !equal([...items.keys()], step.order[from])) return null;
    for (const [id, pair] of Object.entries(step.elements)) {
      if (!equal(items.get(id) ?? null, pair[from])) return null;
      const item = pair[to];
      if (item) items.set(id, item);
      else items.delete(id);
    }
    next.elements = (step.order?.[to] ?? [...items.keys()]).flatMap((id) => items.get(id) ?? []);
  }
  const result = next as Snapshot;
  return validateSnapshot(step.key, result) ? null : result;
}

/** One history for all scenes and world settings. It is still there after a reload. */
export function createHistory(storage: Pick<Storage, "getItem" | "setItem">) {
  const steps: Record<Direction, HistoryEntry[]> = { undo: [], redo: [] };
  const isEntry = (step: HistoryEntry): step is HistoryEntry =>
    !!step &&
    (("kind" in step && step.kind === "world" && !!step.before && !!step.after) ||
      ("key" in step && !!step.key && !!step.elements && !!step.fields));
  try {
    const saved = JSON.parse(storage.getItem(storageKey) ?? "null");
    for (const side of ["undo", "redo"] as const)
      if (Array.isArray(saved?.[side])) steps[side] = saved[side].filter(isEntry);
  } catch {}
  function save() {
    try {
      storage.setItem(storageKey, JSON.stringify(steps));
    } catch {}
  }
  return {
    record(step: HistoryEntry) {
      if ("kind" in step && step.kind === "world" && equal(step.before, step.after)) return;
      steps.undo = [...steps.undo, step].slice(-limit);
      steps.redo = [];
      save();
    },
    next: (direction: Direction) => steps[direction].at(-1),
    /** The next one is over. If it was taken, it can be taken back. */
    pass(direction: Direction, taken: boolean) {
      const step = steps[direction].pop();
      if (step && taken) steps[direction === "undo" ? "redo" : "undo"].push(step);
      save();
    },
  };
}
