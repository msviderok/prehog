import assert from "node:assert/strict";
import test from "node:test";
import { adjacentItem, anchoredScroll, gridHeight, scrollToItem, swatchLayout, visibleItems } from "./library-geometry.ts";

test("virtual window mounts visible rows and one overscan row on either side", () => {
  const { columns, pitch } = swatchLayout(390);
  const count = 157;
  const height = gridHeight(count, columns, pitch, 720);
  assert.deepEqual({ columns, pitch, height }, { columns: 6, pitch: 65, height: 325 });
  assert.deepEqual(visibleItems(count, columns, pitch, 0, height), { start: 0, end: 36 });
  assert.deepEqual(visibleItems(count, columns, pitch, 325, height), { start: 24, end: 66 });
  assert.deepEqual(visibleItems(count, columns, pitch, 326, height), { start: 24, end: 72 });

  const next = adjacentItem("ArrowRight", 59, columns, count);
  assert.equal(next, 60);
  const top = scrollToItem(next, columns, pitch, 325, height);
  assert.equal(top, 390);
  assert.ok(visibleItems(count, columns, pitch, top, height).end > next);
  assert.equal(adjacentItem("End", next, columns, count), 156);
  assert.equal(adjacentItem("Home", 156, columns, count), 0);
});

test("geometry handles empty and short grids and preserves the leading item on resize", () => {
  assert.equal(gridHeight(0, 6, 65, 720), 0);
  assert.equal(gridHeight(1, 6, 65, 10), 65);
  assert.equal(gridHeight(200, 6, 65, 2000), 8 * 65);
  assert.deepEqual(swatchLayout(40), { columns: 1, pitch: 40 });
  assert.equal(anchoredScroll(60, 9, 59), 6 * 59);
  assert.deepEqual(visibleItems(157, 6, 65, 10_000, 325), { start: 157, end: 157 });
});
