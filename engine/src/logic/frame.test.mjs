import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./frame.ts";
const f = m.fitFrame("fit", { width: 796, height: 840 }),
  t = m.fitFrame("tablet", { width: 456, height: 840 });
test("fit fills the available space at scale 1", () =>
  assert.deepEqual(f, { width: 796, height: 840, scale: 1 }));
test("tablet scales down to fit both dimensions", () =>
  assert.deepEqual(t, { width: 768, height: 1024, scale: 456 / 768 }));
test("phone never scales up", () =>
  assert.deepEqual(m.fitFrame("phone", { width: 1400, height: 900 }).scale, 1));
test("frameLabel shows percent only when scaled", () =>
  assert.deepEqual([m.frameLabel(t), m.frameLabel(f)], ["768 × 1024 · 59%", "796 × 840"]));
