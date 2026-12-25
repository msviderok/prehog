import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./rails.ts";
const a = { open: true, width: 350, last: 350 },
  b = { ...a, open: false };
test("a drag stays within 256..480 and snaps below half the minimum", () =>
  assert.deepEqual(
    [m.dragRail(900), m.dragRail(127), m.dragRail(128)],
    [
      { width: 480, snapping: false },
      { width: 256, snapping: true },
      { width: 256, snapping: false },
    ],
  ));
test("releaseRail closes on snap and keeps the last width", () =>
  assert.deepEqual(m.releaseRail(a, 50), b));
test("releaseRail opens at the clamped width and remembers it", () =>
  assert.deepEqual(m.releaseRail(a, 600), { open: true, width: 480, last: 480 }));
test("toggleRail reopens at the last width", () => assert.deepEqual(m.toggleRail(b), a));
test("readRail falls back to defaults on invalid json", () =>
  assert.deepEqual(m.readRail("nope"), m.resetRail()));
