import assert from "node:assert/strict";
import { bindings, resolveKey } from "./keymap.ts";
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

// Load the real tracker with Node's engine-local resolution. The app's SSR
// resolver externalizes Hotkeys to a file URL that Vitest cannot load.
const { getKeyStateTracker } = createRequire(import.meta.url)("@tanstack/hotkeys");
const { escapeStep, focusShortcut, label, searchShortcuts, trackKeys } = createRequire(
  import.meta.url,
)("./shortcuts.ts");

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

const input = (key) => ({
  key,
  code: key,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  repeat: false,
});
test("Tab stays available for focus navigation, fields, modifiers and Play", () => {
  const tab = input("Tab");
  assert.equal(resolveKey(tab, "edit", false), "focus");
  assert.equal(resolveKey(tab, "edit", true), null);
  assert.equal(resolveKey(tab, "play", false), null);
  assert.ok(focusShortcut(tab, false));
  assert.ok(!focusShortcut(tab, true));
  for (const prop of ["repeat", "shiftKey", "ctrlKey", "metaKey", "altKey"])
    assert.ok(!focusShortcut({ ...tab, [prop]: true }, false));
});

test("shortcut help shares registrations and matches task, key and action", () => {
  assert.equal(searchShortcuts("").length, 5);
  for (const { key, title, action } of bindings) {
    assert.equal(resolveKey(input(key), "edit", false), action);
    assert.equal(resolveKey(input(key), "edit", true), null);
    assert.ok(searchShortcuts(title).some((g) => g.entries.some(([binding]) => binding === key)));
  }
  assert.equal(resolveKey({ ...input("?"), shiftKey: true }, "edit", false), "help");
  assert.equal(resolveKey(input("?"), "play", false), null);
  assert.deepEqual(searchShortcuts("  TRANSFORMATIONS  paste shift ")[0]?.entries, [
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

test("TanStack held state clears on blur, visibility, mode switch and dispose", () => {
  const win = new EventTarget(),
    doc = new EventTarget();
  stub("window", win);
  stub("document", doc);
  let text = "";
  const down = (key) => win.dispatchEvent(Object.assign(new Event("keydown"), input(key)));
  const held = trackKeys(
    () => {
      const tracker = getKeyStateTracker();
      text = tracker.getHeldKeys().map(label).join(" ");
      return tracker.store.subscribe(({ heldKeys }) => {
        text = heldKeys.map(label).join(" ");
      }).unsubscribe;
    },
    () => {},
  );
  try {
    for (const clear of [
      () => win.dispatchEvent(new Event("blur")),
      () => doc.dispatchEvent(new Event("visibilitychange")),
      held.reset,
    ]) {
      down("Shift");
      assert.equal(text, label("Shift"));
      clear();
      assert.equal(text, "");
      down("Alt");
      assert.equal(text, label("Alt"));
      held.reset();
    }
  } finally {
    held.dispose();
  }
  down("Shift");
  assert.equal(text, "");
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

test("preferences persist globally and per scene and ignore corrupt entries", () => {
  const values = storage();
  remember("world.spawn", false);
  remember("gridStep", 16);
  remember("overlays.main", { Floor: false, Perspective: true, Triggers: 1 });
  assert.deepEqual(readOverlays("main"), { ...defaultOverlays, Floor: false, Perspective: true });
  assert.deepEqual(readOverlays("tour"), defaultOverlays);
  assert.equal(readPreference("world.spawn"), false);
  assert.equal(readPreference("gridStep"), 16);
  values.set("prehog.engine.workspace.overlays.main", "{");
  assert.deepEqual(readOverlays("main"), defaultOverlays);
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

test("Reset workspace clears all scene and global preferences while preserving unrelated data", () => {
  const values = storage();
  const preserved = [
    "draft.main",
    "live.main",
    "prehog.library.favorites",
    "prehog.engine.clipboard.v1",
    "credits",
  ];
  for (const key of [
    ...preserved,
    railKey("left"),
    railKey("right"),
    cameraKey("main"),
    cameraKey("tour"),
    "prehog.engine.sections.v1",
  ])
    values.set(key, "keep");
  for (const key of [
    "layers.tour",
    "selection.main",
    "world.floor",
    "thumb",
    "overlays.main",
    "rulers",
  ])
    remember(key, true);
  clearWorkspace();
  assert.deepEqual(
    [...values],
    preserved.map((k) => [k, "keep"]),
  );
});
