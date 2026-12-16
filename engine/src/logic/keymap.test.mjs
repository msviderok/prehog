import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./keymap.ts";
const k = (key, opt = {}, mode = "edit", typing = false) =>
  m.resolveKey({ key, ...opt }, mode, typing);
test("backtick toggles mode in both modes", () =>
  assert.deepEqual([k("`"), k("`", {}, "play")], ["toggle-mode", "toggle-mode"]));
test("play mode ignores every other shortcut", () => assert.deepEqual(k("[", {}, "play"), null));
test("typing disables single-key shortcuts but not meta combos", () =>
  assert.deepEqual(
    [k("/", {}, "edit", true), k("z", { metaKey: true }, "edit", true)],
    [null, "undo"],
  ));
test("meta+shift+z is redo and meta+enter is publish", () =>
  assert.deepEqual(
    [k("Z", { metaKey: true, shiftKey: true }), k("Enter", { metaKey: true })],
    ["redo", "publish"],
  ));
test("1 2 3 map to fit tablet phone and [ ] toggle rails", () =>
  assert.deepEqual(
    [..."123[]"].map((x) => k(x)),
    ["view-fit", "view-tablet", "view-phone", "toggle-left", "toggle-right"],
  ));
test("f favorites, c starts compare without repeat, escape cancels", () =>
  assert.deepEqual(
    [k("f"), k("c"), k("c", { repeat: true }), k("Escape")],
    ["favorite", "compare-start", null, "cancel"],
  ));
