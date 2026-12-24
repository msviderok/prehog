import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./keymap.ts";
const k = (key, opt = {}, mode = "edit", typing = false) =>
  m.resolveKey({ key, ...opt }, mode, typing);
test("backtick toggles mode in both modes", () =>
  assert.deepEqual([k("`"), k("`", {}, "play")], ["toggle-mode", "toggle-mode"]));
test("play mode ignores every other shortcut", () => assert.deepEqual(k("[", {}, "play"), null));
test("typing and modifier keys disable library shortcuts", () =>
  assert.deepEqual([k("/", {}, "edit", true), k("f", { metaKey: true })], [null, null]));
test("1 2 3 map to fit tablet phone and [ ] toggle rails", () =>
  assert.deepEqual(
    [..."123[]"].map((x) => k(x)),
    ["view-fit", "view-tablet", "view-phone", "toggle-left", "toggle-right"],
  ));
test("i opens assets, repeat is ignored, F and Escape belong to the canvas", () =>
  assert.deepEqual(
    [k("i"), k("i", { repeat: true }), k("f"), k("Escape")],
    ["assets", null, null, null],
  ));
