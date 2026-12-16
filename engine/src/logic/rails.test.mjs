import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./rails.ts";
const a = { open: true, width: 350, last: 350 },
  b = { ...a, open: false };
test("clampRail keeps left within 240..480 and right within 280..480", () =>
  assert.deepEqual(
    [m.clampRail("left", 100), m.clampRail("left", 900), m.clampRail("right", 100)],
    [240, 480, 280],
  ));
test("dragRail reports snapping below half the minimum", () =>
  assert.deepEqual(
    [m.dragRail("left", 119), m.dragRail("left", 120).snapping],
    [{ width: 240, snapping: true }, false],
  ));
test("releaseRail closes on snap and keeps last width", () =>
  assert.deepEqual(m.releaseRail("left", a, 50), b));
test("releaseRail opens at clamped width and remembers it", () =>
  assert.deepEqual(m.releaseRail("left", a, 600), { open: true, width: 480, last: 480 }));
test("toggleRail reopens at last width", () => assert.deepEqual(m.toggleRail("left", b), a));
test("readRail falls back to defaults on invalid json", () =>
  assert.deepEqual(m.readRail("left", "nope"), m.resetRail("left")));
