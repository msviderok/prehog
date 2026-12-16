import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./history.ts";
const h = m.record(m.emptyHistory(), "a"),
  u = m.undo(h, "b");
test("record clears future and caps past at 100", () =>
  assert.deepEqual(Array.from({ length: 105 }, (_, i) => i).reduce(m.record, u.history), {
    past: Array.from({ length: 100 }, (_, i) => i + 5),
    future: [],
  }));
test("undo then redo round-trips the value", () =>
  assert.deepEqual([u.value, m.redo(u.history, u.value).value], ["a", "b"]));
test("undo on empty history returns null", () =>
  assert.deepEqual(m.undo(m.emptyHistory(), 1), null));
