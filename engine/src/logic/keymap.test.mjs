import test from "node:test";
import assert from "node:assert/strict";
import { bindings, engineKey, resolveKey } from "./keymap.ts";
const press = (key, more = {}) => ({ key, code: key, ...more });
const now = { dialog: false, preview: false, walking: true, movable: false, leavable: false };
const ours = (key, state = {}, more = {}) => engineKey(press(key, more), { ...now, ...state });
const d = { code: "KeyD" };

test("every binding resolves, without modifiers and only once per press", () => {
  for (const { key, action } of bindings) {
    assert.equal(resolveKey(press(key)), action);
    assert.equal(resolveKey(press(key, { metaKey: true })), null);
    assert.equal(resolveKey(press(key, { repeat: true })), null);
    assert.ok(ours(key));
  }
  assert.equal(resolveKey(press("?", { shiftKey: true })), "help");
});
test("WASD walks the player until it moves the canvas", () => {
  assert.equal(ours("d", {}, d), false);
  assert.equal(ours("D", {}, { ...d, shiftKey: true }), false);
  assert.equal(ours("d", { walking: false }, d), true);
});
test("arrows walk, unless something is selected", () => {
  assert.equal(ours("ArrowLeft"), false);
  assert.equal(ours("ArrowLeft", { movable: true }), true);
});
test("the keys of an encounter stay the game's", () => {
  for (const key of ["e", "E", "q", "i", "Enter", "Shift"]) assert.equal(ours(key), false);
});
test("a dialog of the game has every key but pause", () => {
  for (const key of ["1", "p", "`", "Escape", " "])
    assert.equal(ours(key, { dialog: true, leavable: true }), false);
  assert.equal(ours("F8", { dialog: true }), true);
});
test("on a phone or a tablet the game has everything the sidebar doesn't need", () => {
  const preview = { preview: true, walking: false, movable: true };
  assert.equal(ours("d", preview, d), false);
  assert.equal(ours(" ", preview, { code: "Space" }), false);
  assert.equal(ours("ArrowLeft", preview), false);
  assert.equal(ours("1", preview), true);
  assert.equal(ours("z", preview, { metaKey: true }), true);
});
test("Escape is the engine's only while it has something to leave", () => {
  assert.equal(ours("Escape"), false);
  assert.equal(ours("Escape", { leavable: true }), true);
});
