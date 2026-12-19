import assert from "node:assert/strict";
import { comparison, timeline } from "./revision-diff.ts";
import { changeSummary, sceneChanges } from "../../../engine-bridge/revision.ts";

const { test } = process.env.VITEST ? await import("vite-plus/test") : await import("node:test");
const asset = (id, x = 10) => ({
  id,
  kind: "asset",
  plane: "floor",
  routeId: "/r/",
  asset: "a.png",
  scale: 1,
  x,
  y: 20,
});
const layout = (elements, floor = { left: 0, right: 100, top: 80, bottom: 90 }) => ({
  scene: "main",
  floor,
  spawn: { x: 5, y: 85 },
  elements,
});

test("changeSummary counts added, removed and changed elements", () => {
  const current = layout([asset("a"), asset("b"), asset("c")]);
  const revision = layout([asset("a", 30), asset("c"), asset("d")]);
  assert.equal(changeSummary(current, revision), "1 added · 1 removed · 1 changed");
});

test("changeSummary reports order, floor and identical layouts", () => {
  const current = layout([asset("a"), asset("b")]);
  assert.equal(changeSummary(current, layout([asset("a"), asset("b")])), "No changes");
  assert.equal(
    changeSummary(
      current,
      layout([asset("b"), asset("a")], { left: 0, right: 100, top: 70, bottom: 90 }),
    ),
    "order · floor edges",
  );
});

test("changeSummary describes perspective anchors", () => {
  const current = { far: { scale: 0.85 }, near: { scale: 1 } };
  assert.equal(
    changeSummary(current, { far: { scale: 0.8 }, near: { scale: 1 } }),
    "1 anchor changed · far",
  );
  assert.equal(
    changeSummary(current, { far: { scale: 0.9 }, near: { scale: 1.05 } }),
    "2 anchors changed · far, near",
  );
  assert.equal(changeSummary(current, current), "No changes");
});

test("changes run from history to draft and ignore object field order", () => {
  const a = asset("a"),
    b = asset("b"),
    moved = asset("a", 33);
  const before = layout([a, b, asset("gone")]);
  const draft = layout([{ x: 10, ...b }, moved, asset("new"), asset("more")]);
  assert.deepEqual(sceneChanges(before, draft), {
    added: [asset("new"), asset("more")],
    removed: [asset("gone")],
    changed: [{ previous: a, item: moved }],
    reordered: true,
    floor: false,
    spawn: false,
  });
  assert.equal(changeSummary(before, draft), "2 added · 1 removed · 1 changed · order");
  assert.equal(changeSummary(null, draft), "4 added");
});

test("comparison freezes the other scope and ignores legacy anchor coordinates on flat floors", () => {
  const flat = layout([], { left: 0, right: 99, top: 85, bottom: 85 });
  const current = { far: { scale: 0.7 }, near: { scale: 1.2 } };
  const legacy = { far: { y: 7, scale: 0.8 }, near: { y: 93, scale: 1.1 } };
  const global = comparison(flat, current, legacy);
  assert.equal(global.layout, flat);
  assert.deepEqual(global.perspective, { far: { scale: 0.8 }, near: { scale: 1.1 } });
  const scene = comparison(layout([asset("one")]), current, flat);
  assert.equal(scene.perspective, current);
  assert.equal(scene.layout, flat);
  assert.equal(changeSummary(legacy, global.perspective), "No changes");
});

test("timeline interleaves equal revision numbers by date and retains legacy rows", () => {
  const scene = [
    { revision: 2, date: 6, description: "new" },
    { revision: 1, date: 1, summary: "5 elements" },
  ];
  const global = [
    { revision: 2, date: 8 },
    { revision: 1, date: 3, restoredFrom: 1 },
  ];
  const rows = (filter) => timeline("main", scene, global, filter);
  assert.deepEqual(
    rows("All").map((r) => [r.key, r.revision]),
    [
      ["perspective", 2],
      ["main", 2],
      ["perspective", 1],
      ["main", 1],
    ],
  );
  assert.equal(rows("Scene")[1].summary, "5 elements");
  assert.equal(rows("Global")[1].restoredFrom, 1);
  assert.equal(rows("Scene").length, 2);
});
