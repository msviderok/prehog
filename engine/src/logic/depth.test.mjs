import test from "node:test";
import assert from "node:assert/strict";
import { applyEdit } from "./layout-edit.ts";
import { backToFront, place, step } from "./depth.ts";

const scene = [
  { id: "far", depth: 60 },
  { id: "near", depth: 90 },
  { id: "middle", depth: 80 },
];
const order = (layers, changes) => {
  const by = new Map(changes.map((c) => [c.id, c.depth]));
  return backToFront(layers.map((l) => ({ ...l, depth: by.get(l.id) ?? l.depth }))).map(
    (l) => l.id,
  );
};

test("an object goes halfway between its new neighbours", () => {
  assert.deepEqual(place(scene, "near", 1), [{ id: "near", depth: 70 }]);
  assert.deepEqual(place(scene, "near", 0), [{ id: "near", depth: 59 }]);
  assert.deepEqual(place(scene, "far", 2), [{ id: "far", depth: 91 }]);
});
test("staying in place changes nothing", () => {
  assert.deepEqual(place(scene, "middle", 1), []);
  assert.deepEqual(step(scene, "far", -1), []);
  assert.deepEqual(step(scene, "near", 1), []);
  assert.deepEqual(step(scene, "nobody", 1), []);
});
test("a step swaps it with one neighbour", () => {
  assert.deepEqual(order(scene, step(scene, "far", 1)), ["middle", "far", "near"]);
  assert.deepEqual(order(scene, step(scene, "near", -1)), ["far", "near", "middle"]);
});
test("neighbours that are equally deep make room", () => {
  const row = ["a", "b", "c"].map((id) => ({ id, depth: 70 }));
  assert.deepEqual(order(row, place(row, "c", 1)), ["a", "c", "b"]);
  assert.deepEqual(order(row, place(row, "a", 1)), ["b", "a", "c"]);
});
test("depths stay inside the scene at both ends", () => {
  const front = [
    { id: "a", depth: 40 },
    { id: "b", depth: 100 },
    { id: "c", depth: 104 },
  ];
  const changes = place(front, "a", 2);
  assert.deepEqual(order(front, changes), ["b", "c", "a"]);
  assert.ok(changes.every((c) => c.depth >= 0 && c.depth <= 100));
  const back = [
    { id: "a", depth: 0 },
    { id: "b", depth: 0 },
    { id: "c", depth: 50 },
  ];
  const behind = place(back, "c", 0);
  assert.deepEqual(order(back, behind), ["c", "a", "b"]);
  assert.ok(behind.every((c) => c.depth >= 0 && c.depth <= 100));
});
test("moving an object takes its own depth along", () => {
  const asset = { kind: "asset", id: "a", x: 10, y: 20, scale: 1, plane: "floor", depthY: 80 };
  const layout = { scene: "main", elements: [asset], floor: {}, spawn: {} };
  const move = (y) =>
    applyEdit(layout, { type: "move", id: "a", delta: { x: 0, y } }).elements[0].depthY;
  assert.equal(move(5), 85);
  assert.equal(move(50), 100);
  delete asset.depthY;
  assert.equal(move(5), undefined);
});
