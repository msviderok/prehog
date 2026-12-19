import { test, assert } from "vite-plus/test";
import type { AssetElement, Layout } from "../../../engine-bridge/layout-types";
import { validateSnapshot } from "../../../engine-bridge/layout-types";
import { applyEdit, frameToWorldDelta, type LayoutEdit } from "./layout-edit";
import { arrange, intersects, layerBox, matchSize, translate } from "./selection";
const scene = { width: 2000, height: 1000 };
const natural = { width: 200, height: 80 };
const asset = (id: string, x: number, scale = 1): AssetElement => ({
  kind: "asset",
  plane: "backdrop",
  routeId: "main",
  asset: "shop.png",
  x,
  y: 30,
  scale,
  id,
});
const items = [asset("one", 10), asset("two", 27, 2), asset("three", 70)];
const layout: Layout = {
  scene: "main",
  floor: { left: 0, right: 100, top: 20, bottom: 90 },
  spawn: { x: 20, y: 50 },
  elements: items,
};
const boxes = items.map((a) => layerBox(a, natural, scene));
function changed(edit: LayoutEdit, base = layout) {
  const result = applyEdit(base, edit) as Layout;
  assert.equal(validateSnapshot("main", result), undefined);
  return result.elements.filter((a) => a.kind === "asset");
}
test("group drag preserves fractional spacing and clamps once at a shared boundary", () => {
  const shifts = [0.1, 1, 16].map((z) =>
    frameToWorldDelta(42 * z, 7 * z, { width: 2000 * z, height: 1000 * z } as DOMRect),
  );
  for (const d of shifts) {
    const next = changed(translate(items, d));
    assert.closeTo(next[0]!.x, 12.1, 1e-10);
    assert.closeTo(next[2]!.x - next[0]!.x, 60, 1e-10);
  }
  assert.deepEqual(
    changed(translate(items, { x: 80, y: 0 })).map((a) => a.x),
    [60, 77, 120],
  );
});
test("alignment, distribution and spacing account for different rendered widths", () => {
  for (const [mode, x] of [
    ["end", [70, 60, 70]],
    ["center", [40, 35, 40]],
    ["distribute", [10, 35, 70]],
    ["space", [10, 21, 42]],
  ] as const)
    assert.deepEqual(
      changed(arrange(boxes, "x", mode, 1)).map((a) => a.x),
      [...x],
    );
});
test("match dimensions respects scale, selection order and stretch", () => {
  const b = layerBox({ ...items[1]!, stretchY: 2 }, natural, scene);
  const next = changed(matchSize([boxes[0]!, b], "both"), {
    ...layout,
    elements: [items[0]!, b.asset],
  });
  assert.equal(next[1]!.width, 100);
  assert.equal(next[1]!.height, 20);
});
test("rotated bounds use the logical scene aspect ratio, including marquee edge contact", () => {
  const b = layerBox({ ...items[0]!, rotate: 90 }, natural, scene);
  assert.closeTo(b.width, 4, 1e-10);
  assert.closeTo(b.height, 20, 1e-10);
  assert.ok(intersects(b, { x: 17, y: 34, width: 1, height: 1 }));
  assert.ok(!intersects(b, { x: 18, y: 34, width: 1, height: 1 }));
});
test("rename keeps identity, ordering skips protected or floor targets", () => {
  const edit = { type: "order", id: "one", target: "three" } as const;
  assert.deepEqual(
    changed(edit).map((a) => a.id),
    ["two", "three", "one"],
  );
  assert.equal(applyEdit(layout, edit, ["one"]), layout);
  const floor = { ...layout, elements: items.map((a) => ({ ...a, plane: "floor" as const })) };
  assert.equal(applyEdit(floor, edit), floor);
  const renamed = changed({ type: "rename", id: "one", name: " Shop " });
  assert.equal(renamed[0]!.name, "Shop");
  assert.equal(renamed[0]!.id, "one");
});
test("override depth uses world units, clearing returns to automatic depth", () => {
  const a = { ...items[0]!, plane: "floor" as const, depthY: 101 };
  assert.ok(validateSnapshot("main", { ...layout, elements: [a] }));
  const restored = changed(
    { type: "asset", id: "one", fields: { depthY: undefined } },
    { ...layout, elements: [a] },
  );
  assert.equal("depthY" in restored[0]!, false);
});
