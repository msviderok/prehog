import test from "node:test";
import assert from "node:assert/strict";
import { nextStep, timing } from "./sfx.ts";
test("steps vary without immediate repeats, including a single choice", () => {
  for (let last = 0; last < 4; last++)
    for (const draw of [0, 0.5, 0.999]) {
      const index = nextStep(4, last, draw);
      assert.ok(index >= 0 && index < 4 && index !== last);
    }
  assert.equal(nextStep(1, 0, 0.2), 0);
});
test("running speeds loops but only halves the step interval", () => {
  assert.deepEqual(timing("loop", 1.25, true), { rate: 2.5, interval: 0 });
  assert.deepEqual(timing("steps", 1, false), { rate: 1, interval: 500 });
  assert.deepEqual(timing("steps", 1, true), { rate: 1, interval: 250 });
});
