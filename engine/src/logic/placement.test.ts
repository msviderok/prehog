import { assert, test } from "vite-plus/test";
import { features, newAsset, replaceImage, snap, type Source } from "./placement";
import { applyEdit } from "./layout-edit";
import { translate } from "./selection";
import type { Layout, AssetElement } from "../../../engine-bridge/layout-types";
const size = { width: 2000, height: 1000 },
  options = { grid: true, pixels: true, objects: true, step: 8 };
const source: Source = {
  routeId: "main",
  name: "house.png",
  src: "house.png",
  width: 200,
  height: 400,
};
const point = { x: 31.23, y: 48.72 },
  moving = features({ ...point, width: 4, height: 12 }),
  empty = { x: [], y: [] };
test("floor follows bottom center and backdrop follows center at rendered scale", () => {
  const floor = newAsset(source, "floor", point, size, "floor-item");
  const back = newAsset(source, "backdrop", point, size, "back-item");
  assert.closeTo(floor.x + 1.5, point.x, 1e-10);
  assert.closeTo(floor.y + 12, point.y, 1e-10);
  assert.closeTo(back.y + 6, point.y, 1e-10);
});
test("grid is logical and independent of zoom and aspect ratio", () => {
  for (const zoom of [0.06, 0.1, 1, 16]) {
    const result = snap(point, moving, empty, size, zoom, options);
    assert.closeTo(result.point.x * 20, 624, 1e-10);
    assert.closeTo(result.point.y * 10, 488, 1e-10);
  }
});
test("object edges win inside the screen tolerance and only on matching axes", () => {
  const near = { x: [35.43], y: [] };
  const aligned = snap(point, moving, near, size, 1, options);
  assert.closeTo(aligned.point.x, 31.43, 1e-10);
  assert.deepEqual(
    aligned.guides.map((g) => g.kind),
    ["align", "grid"],
  );
  assert.equal(snap(point, moving, near, size, 2, options).guides[0]?.kind, "grid");
  assert.deepEqual(snap(point, moving, near, size, 1, options, true), { point, guides: [] });
});
test("whole pixel alignment and custom steps are independent", () => {
  const pixel = snap(point, moving, empty, size, 1, { ...options, grid: false });
  assert.closeTo(pixel.point.x * 20, 625, 1e-10);
  assert.closeTo(pixel.point.y * 10, 487, 1e-10);
  assert.deepEqual(
    snap(point, moving, empty, size, 1, { ...options, grid: false, pixels: false }).point,
    point,
  );
  assert.closeTo(
    snap(point, moving, empty, size, 1, { ...options, step: 12.5 }).point.x * 20,
    625,
    1e-10,
  );
});
test("one snapped movement preserves spacing and drawn hitboxes", () => {
  const first: AssetElement = {
    ...newAsset(source, "floor", point, size, "first"),
    obstacle: { box: "drawn", rect: { x1: 30, y1: 40, x2: 33, y2: 45 } },
  };
  const second = { ...first, id: "second", x: first.x + 4.54 };
  const layout: Layout = {
    scene: "main",
    elements: [first, second],
    floor: { top: 10, bottom: 90, left: 0, right: 100 },
    spawn: point,
  };
  const destination = snap(point, moving, empty, size, 1, options).point;
  const result = applyEdit(
    layout,
    translate([first, second], { x: destination.x - point.x, y: destination.y - point.y }),
  ) as Layout;
  const a = result.elements[0] as AssetElement;
  assert.closeTo(result.elements[1]!.x - a.x, 4.54, 1e-10);
  assert.ok(a.obstacle?.box === "drawn");
  assert.closeTo(a.obstacle.rect.x1, 29.97, 1e-10);
});
test("replacement keeps identity, transforms, drawn hitbox, and depth", () => {
  const before: AssetElement = {
    ...newAsset(source, "floor", point, size, "fixed"),
    name: "Market",
    rotate: 32,
    depthY: 77,
    flipX: true,
    width: 500,
    obstacle: { box: "drawn", rect: { x1: 0, y1: 0, x2: 4, y2: 3 } },
  };
  assert.deepEqual(replaceImage(before, { ...source, name: "new.png" }), {
    ...before,
    asset: "new.png",
  });
});
