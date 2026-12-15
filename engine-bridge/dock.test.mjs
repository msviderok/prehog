import assert from "node:assert/strict";
import test from "node:test";
import { clampDockWidth, maxDockWidth, releaseDockWidth, rememberedDockWidth } from "./dock.ts";

test("snap closes below 200, keeps compact at 200 and clamps to 45vw", () => {
  assert.equal(releaseDockWidth(199, 1440), 0);
  assert.equal(releaseDockWidth(200, 1440), 320);
  assert.equal(releaseDockWidth(439, 1440), 420);
  assert.equal(releaseDockWidth(560 + 22, 1440), 560);
  assert.equal(releaseDockWidth(560 + 23, 1440), 583);
  assert.equal(releaseDockWidth(638, 1440), 648);
  assert.equal(releaseDockWidth(900, 1440), 648);
  assert.equal(releaseDockWidth(555, 1100), 495);
  assert.equal(maxDockWidth(719), 323);
  assert.equal(clampDockWidth(420, 700), 315);
  assert.equal(rememberedDockWidth(560, 0), 560);
  assert.equal(rememberedDockWidth(420, 560), 560);
});
