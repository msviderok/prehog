import { assert, test } from "vite-plus/test";
import {
  validateSnapshot,
  type AssetElement,
  type Layout,
  type Point,
} from "../../../engine-bridge/layout-types";
import { applyEdit, type LayoutEdit } from "./layout-edit";
import { layerBox, enclosing, translate } from "./selection";
import { direction, handles, resize, rotation, transformFrame } from "./transforms";
import { arithmetic } from "./arithmetic";
import { copies, createClipboard, pasteOffset } from "./clipboard";

const size = { width: 2000, height: 1000 };
const natural = { width: 200, height: 80 };
const asset: AssetElement = {
  id: "a",
  kind: "asset",
  routeId: "main",
  asset: "tree.png",
  plane: "floor",
  x: 20.124,
  y: 40.2,
  scale: 1,
};
const layout: Layout = {
  scene: "experience",
  elements: [],
  floor: { top: 40, left: 0, right: 100, bottom: 90 },
  spawn: { x: 10, y: 70 },
};
const box = (a: AssetElement) => layerBox(a, natural, size);
const changed = (a: AssetElement, edit: LayoutEdit) =>
  (applyEdit({ ...layout, elements: [a] }, edit) as Layout).elements[0] as AssetElement;
const plain = { shift: false, alt: false };
const close = (a: number, b: number) => assert.closeTo(a, b, 1e-9);
function anchor(a: AssetElement, d: Point) {
  const f = transformFrame([box(a)], size),
    r = (f.angle * Math.PI) / 180;
  const y = (-d.y * f.height) / 2,
    x = (-d.x * f.width) / 2 + y * Math.tan((f.skew * Math.PI) / 180);
  return { x: f.x + Math.cos(r) * x - Math.sin(r) * y, y: f.y + Math.sin(r) * x + Math.cos(r) * y };
}
for (const h of handles)
  test(h + " preserves opposite anchor through Shift and Alt changes", () => {
    const a = { ...asset, rotate: 37, skew: -12, stretchY: 1.4 };
    const frame = transformFrame([box(a)], size);
    const d = direction(h);
    for (const keys of [
      plain,
      { shift: true, alt: false },
      { shift: true, alt: true },
      { shift: false, alt: true },
      plain,
    ]) {
      const b = changed(a, resize([box(a)], size, h, { x: 28, y: 17 }, keys));
      const fixed = keys.alt ? { x: 0, y: 0 } : d;
      close(anchor(a, fixed).x, anchor(b, fixed).x);
      close(anchor(a, fixed).y, anchor(b, fixed).y);
      const f = transformFrame([box(b)], size);
      if (!keys.shift) close(f.width / f.height, frame.width / frame.height);
      else {
        if (!d.x) close(frame.width, f.width);
        if (!d.y) close(frame.height, f.height);
        assert.notEqual(f.width / f.height, frame.width / frame.height);
      }
    }
  });
test("Shift changes just the side axis and leaves fractional coordinates untouched", () => {
  const a = changed(
    asset,
    resize([box(asset)], size, "e", { x: 20, y: 37 }, { shift: true, alt: false }),
  );
  assert.equal(a.y, asset.y);
  assert.equal(a.x, asset.x);
  close(a.width!, 220);
  assert.isUndefined(a.height);
  const stretch = { ...asset, sizing: "stretch" as const };
  close(changed(stretch, resize([box(stretch)], size, "e", { x: 20, y: 37 }, plain)).width!, 220);
});
test("rotation around the centre snaps the absolute angle across the wrap point", () => {
  const a = { ...asset, rotate: 165 },
    f = transformFrame([box(a)], size);
  const start = { x: f.x + 100, y: f.y },
    delta = { x: 0, y: 50 };
  close(
    rotation([box(a)], size, start, delta, false).angle,
    (Math.atan(0.5) * 180) / Math.PI - 195,
  );
  const turn = rotation([box(a)], size, start, delta, true);
  assert.equal(turn.angle, -165);
  const b = changed(a, turn.edit);
  assert.equal(b.rotate, -165);
  close(a.x, b.x);
  close(a.y, b.y);
});
test("tiled edges keep their pitch and leaving Tile clears the repeat size", () => {
  for (const repeat of ["x", "y", "both"] as const) {
    const a = { ...asset, repeat, tile: 35 };
    const b = changed(a, resize([box(a)], size, "se", { x: 73, y: 20 }, plain));
    close(b.width! * b.tile!, natural.width * a.tile);
    assert.equal(b.repeat, repeat);
    assert.isUndefined(changed(b, { type: "asset", id: a.id, fields: { repeat: "none" } }).tile);
  }
});
const rect = { x1: 21, y1: 44, x2: 27, y2: 47 };
test("drawn hitboxes follow size and movement unless detached", () => {
  for (const detached of [true, false]) {
    const a: AssetElement = { ...asset, obstacle: { box: "drawn", rect, detached } };
    const b = changed(
      a,
      resize([box(a)], size, "se", { x: 100, y: 80 }, { shift: true, alt: false }),
    );
    const c = changed(b, translate([b], { x: 4, y: -2 }));
    assert.ok(c.obstacle?.box === "drawn");
    if (detached) assert.deepEqual(c.obstacle.rect, rect);
    else {
      close(c.obstacle.rect.x1, c.x + (rect.x1 - a.x) * 1.5);
      close(c.obstacle.rect.y1, c.y + (rect.y1 - a.y) * 2);
      close(c.obstacle.rect.x2 - c.obstacle.rect.x1, 9);
      close(c.obstacle.rect.y2 - c.obstacle.rect.y1, 6);
    }
  }
});
test("vertical stretch uses the rendered centre, sprite boxes remain derived", () => {
  const obstacle = { box: "drawn", rect } as const;
  const edit = {
    type: "asset",
    id: asset.id,
    natural,
    sceneHeight: size.height,
    fields: { stretchY: 2 },
  } as const;
  const b = changed({ ...asset, obstacle }, edit);
  assert.ok(b.obstacle?.box === "drawn");
  close(b.obstacle.rect.y1, rect.y1 * 2 - (asset.y + 4));
  assert.deepEqual(changed({ ...asset, obstacle: { box: "sprite" } }, edit).obstacle, {
    box: "sprite",
  });
});
test("editing a generated edge creates one precise drawn rectangle", () => {
  const b = changed(asset, {
    type: "box-edge",
    id: asset.id,
    initial: rect,
    edge: "x2",
    value: 28.123456,
  });
  assert.deepEqual(b.obstacle, { box: "drawn", rect: { ...rect, x2: 28.123456 } });
});
test("bounded arithmetic respects precedence, unary signs and left associativity", () => {
  assert.equal(arithmetic("  1 + 2 * -(3 - .5) "), -4);
  assert.equal(arithmetic("12 / 3 / 2 - -4"), 6);
  for (const s of [
    "",
    "()",
    "((2)",
    "3 4",
    "1/0",
    "2/0*0",
    "Math.PI",
    "0x10",
    "1e20",
    "1+".repeat(48) + "1",
    "(".repeat(17) + "1" + ")".repeat(17),
  ])
    assert.isUndefined(arithmetic(s), s);
});
test("cross-scene copies get fresh IDs and preserve transforms, offsets, cropped provenance and pending status", () => {
  const hash = "a".repeat(64);
  const a: AssetElement = {
    ...asset,
    routeId: "upload",
    asset: hash + ".png",
    rotate: 40,
    repeat: "both",
    tile: 20,
    flipX: true,
    obstacle: { box: "drawn", rect },
    upload: {
      width: 16,
      height: 16,
      url: "https://example.com/tree.png",
      key: "tree",
      sha256: hash,
      footprint: { x1: 2, y1: 12, x2: 14, y2: 16 },
      credit: {
        packId: "trees",
        pack: "Trees",
        image: "tree.png",
        originalHash: hash,
        width: 64,
        height: 64,
        source: "",
        creator: "Artist",
        license: "",
        attribution: "Artist",
        evidence: hash,
        confirmed: false,
        crop: { x: 16, y: 16, size: 16 },
      },
    },
  };
  const clip = createClipboard();
  clip.copy([a, { ...asset, id: "b", x: 50 }]);
  const group = clip.read(layout);
  const delta = pasteOffset(group, { x: 50, y: 50 }, size, () => natural);
  const pasted = copies(group, delta);
  const b = pasted[0]!;
  assert.notEqual(a.id, b.id);
  assert.notEqual(b.id, pasted[1]!.id);
  assert.deepEqual(b.upload, a.upload);
  assert.equal(b.rotate, a.rotate);
  assert.equal(b.tile, a.tile);
  assert.ok(b.obstacle?.box === "drawn");
  close(b.obstacle.rect.x1, rect.x1 + delta.x);
  close(pasted[1]!.x - b.x, 50 - a.x);
  const bounds = enclosing(pasted.map((item) => layerBox(item, item.upload ?? natural, size)))!;
  close(bounds.x + bounds.width / 2, 50);
  close(bounds.y + bounds.height / 2, 50);
  assert.isUndefined(validateSnapshot("experience", { ...layout, elements: pasted }, true));
  assert.isString(validateSnapshot("experience", { ...layout, elements: pasted }));
});
test("duplicate repeats the last adjusted displacement only for that selection", () => {
  const clip = createClipboard(),
    step = clip.offset([asset], size, 8);
  assert.deepEqual(step, { x: 0.4, y: 0.8 });
  const added = copies([asset], step);
  clip.remember(added, step);
  added[0]!.x += 3;
  close(clip.offset(added, size, 8).x, 3.4);
  assert.deepEqual(clip.offset([asset], size, 8), step);
  clip.reset();
  assert.deepEqual(clip.offset(added, size, 8), step);
});
