import assert from "node:assert/strict";
import { bindings } from "./keymap.ts";
import { createRequire } from "node:module";
import {
  cameraKey,
  clearWorkspace,
  defaultOverlays,
  existingIds,
  railKey,
  readOverlays,
  readPreference,
  remember,
  restoreSelection,
} from "./workspace.ts";

// Load Hotkeys with Node's engine-local resolution. The app's SSR
// resolver externalizes it to a file URL that Vitest cannot load.
const { escapeStep, searchShortcuts } = createRequire(import.meta.url)("./shortcuts.ts");

const { test, afterEach } = process.env.VITEST
  ? await import("vite-plus/test")
  : await import("node:test");
const globals = new Map();
function stub(name, value) {
  globals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, name, { configurable: true, value });
}
afterEach(() => {
  for (const [name, descriptor] of globals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
  globals.clear();
});

test("shortcut help shares registrations and matches task, key and action", () => {
  assert.equal(searchShortcuts("").length, 5);
  for (const { key, title } of bindings)
    assert.ok(searchShortcuts(title).some((g) => g.entries.some(([binding]) => binding === key)));
  assert.deepEqual(searchShortcuts("  CHANGE  paste shift ")[0]?.entries, [
    ["Mod+Shift+V", "Paste in place"],
  ]);
  assert.deepEqual(searchShortcuts("missing"), []);
});

test("each Escape handles only the first remaining step", () => {
  const calls = [];
  const take = (step) => () => {
    if (calls.includes(step)) return false;
    calls.push(step);
    return true;
  };
  const actions = {
    cancel: take("drag"),
    dismiss: take("popup"),
    leaveMode: take("collision"),
    deselect: take("selection"),
  };
  for (let n = 1; n <= 4; n++) {
    assert.equal(escapeStep(actions), true);
    assert.equal(calls.length, n);
  }
  assert.deepEqual(calls, ["drag", "popup", "collision", "selection"]);
  assert.equal(escapeStep(actions), false);
});

function storage() {
  const values = new Map();
  stub("localStorage", {
    get length() {
      return values.size;
    },
    key: (i) => [...values.keys()][i] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  });
  return values;
}

test("preferences persist and ignore corrupt entries", () => {
  const values = storage();
  remember("world.spawn", false);
  remember("gridStep", 16);
  remember("overlays", { Floor: false, Perspective: true, Triggers: 1 });
  assert.deepEqual(readOverlays(), { ...defaultOverlays, Floor: false, Perspective: true });
  assert.equal(readPreference("world.spawn"), false);
  assert.equal(readPreference("gridStep"), 16);
  values.set("prehog.engine.workspace.overlays", "{");
  assert.deepEqual(readOverlays(), defaultOverlays);
});

test("reload removes deleted, duplicate and ineligible layer IDs and preserves order", () => {
  const ids = ["b", "missing", "a", "b", "locked", "hidden"];
  const items = ["a", "b", "locked", "hidden"].map((id) => ({ id, kind: "asset" }));
  const eligible = (id) => !["hidden", "locked"].includes(id);
  assert.deepEqual(existingIds(ids, new Set(["b", "a"])), ["b", "a"]);
  assert.deepEqual(restoreSelection(ids, items, eligible), { selection: "a", ids: ["b", "a"] });
  assert.deepEqual(restoreSelection(["missing"], items, eligible), { selection: null, ids: [] });
  assert.deepEqual(restoreSelection(["spawn"], items, eligible), { selection: "spawn", ids: [] });
  assert.deepEqual(restoreSelection(["door"], [{ kind: "encounter", id: "door" }], eligible), {
    selection: "door",
    ids: [],
  });
});

test("Reset workspace clears all preferences while preserving unrelated data", () => {
  const values = storage();
  const preserved = [
    "draft.main",
    "live.main",
    "prehog.library.favorites",
    "prehog.engine.clipboard.v1",
    "prehog.engine.history.v1",
    "credits",
  ];
  for (const key of [...preserved, railKey, cameraKey, "prehog.engine.sections.v1"])
    values.set(key, "keep");
  for (const key of ["layers.experience", "selection.main", "world.floor", "thumb", "overlays"])
    remember(key, true);
  clearWorkspace();
  assert.deepEqual(
    [...values],
    preserved.map((k) => [k, "keep"]),
  );
});
