import assert from "node:assert/strict";
import { validateSnapshot, scenes } from "../../../engine-bridge/layout-types.ts";
import {
  applyEdit,
  frameToWorldDelta,
  newObstacle,
  spriteToDrawn,
  uploadElementId,
  worldToFrame,
} from "./layout-edit.ts";

const { test } = process.env.VITEST ? await import("vite-plus/test") : await import("node:test");
const asset = {
  id: "asset",
  kind: "asset",
  plane: "floor",
  routeId: "/assets/",
  asset: "sprite.png",
  scale: 1,
  x: 10,
  y: 20,
  obstacle: { box: "drawn", rect: { x1: 10, x2: 14, y1: 22, y2: 26 } },
};
const layout = {
  scene: scenes[0],
  floor: { left: 5, right: 95, top: 85, bottom: 90 },
  spawn: { x: 6, y: 90 },
  elements: [asset],
};

test("move shifts x/y and a drawn Obstacle box by the same delta", () => {
  const edited = applyEdit(layout, { type: "move", id: asset.id, delta: { x: 1, y: -2 } })
    .elements[0];
  assert.deepEqual(
    [edited.x, edited.y, edited.obstacle.rect],
    [11, 18, { x1: 11, x2: 15, y1: 20, y2: 24 }],
  );
});

test("Sprite → Drawn copies the sprite box rounded to 0.1", () => {
  const sprite = { x1: 10.12, x2: 12.37, y1: 20.21, y2: 21.04 };
  const converted = spriteToDrawn(sprite);
  assert.deepEqual(converted, { box: "drawn", x1: 10.1, x2: 12.4, y1: 20.2, y2: 21 });
  const edited = applyEdit(
    { ...layout, elements: [{ ...asset, obstacle: { box: "sprite" } }] },
    { type: "obstacle", id: asset.id, mode: "drawn", sprite },
  );
  const { box, ...rect } = converted;
  assert.deepEqual(edited.elements[0].obstacle, { box, rect });
});

test("Backdrop plane clears the Obstacle", () => {
  const edited = applyEdit(layout, { type: "asset", id: asset.id, fields: { plane: "backdrop" } })
    .elements[0];
  assert.equal(edited.plane, "backdrop");
  assert.equal("obstacle" in edited, false);
});

test("Walk on X only sets bottom = top; unchecking sets top + 10 capped at 100", () => {
  const flat = applyEdit(layout, { type: "flat", value: true });
  assert.equal(flat.floor.bottom, 85);
  assert.equal(flat.spawn.y, 85);
  const moved = applyEdit(flat, { type: "edge", edge: "top", value: 97 });
  assert.equal(moved.floor.bottom, 97);
  assert.equal(applyEdit(moved, { type: "flat", value: false }).floor.bottom, 100);
});

test("edges keep left < right - 2 and top <= bottom while dragging", () => {
  const edited = applyEdit(layout, { type: "edge", edge: "left", value: 100 });
  assert.ok(edited.floor.left < edited.floor.right - 2);
  const raised = applyEdit(edited, { type: "edge", edge: "top", value: 100 });
  assert.equal(raised.floor.top, raised.floor.bottom);
  assert.equal(validateSnapshot(raised.scene, raised), undefined);
});

test("spawn clamps on both axes and follows edited edges", () => {
  const edited = applyEdit(layout, { type: "spawn", point: { x: 110, y: -2 } });
  assert.deepEqual(edited.spawn, { x: 95, y: 85 });
  const next = applyEdit(edited, { type: "edge", edge: "right", value: 10 });
  assert.deepEqual(next.spawn, { x: 10, y: 85 });
  assert.equal(validateSnapshot(next.scene, next), undefined);
});

test("drawn Obstacles and narrow Floor edges preserve a 0.1 minimum span", () => {
  let edited = applyEdit(layout, { type: "box-edge", id: asset.id, edge: "x1", value: 20 });
  edited = applyEdit(edited, { type: "box-edge", id: asset.id, edge: "y2", value: 10 });
  const rect = edited.elements[0].obstacle.rect;
  assert.ok(Math.abs(rect.x2 - rect.x1 - 0.1) < 1e-10);
  assert.ok(Math.abs(rect.y2 - rect.y1 - 0.1) < 1e-10);
  const narrow = {
    ...layout,
    floor: { ...layout.floor, left: 99, right: 100 },
    spawn: { x: 99, y: 90 },
  };
  const next = applyEdit(narrow, { type: "edge", edge: "right", value: 98 });
  assert.equal(next.floor.right, 99.1);
  assert.equal(validateSnapshot(next.scene, next), undefined);
});

test("Perspective edits and clamps each scale", () => {
  const original = { far: { scale: 0.85 }, near: { scale: 1 } };
  const far = applyEdit(original, { type: "anchor", anchor: "far", value: 0 });
  assert.deepEqual(far, { far: { scale: 0.5 }, near: { scale: 1 } });
  const near = applyEdit(original, { type: "anchor", anchor: "near", value: 2 });
  assert.deepEqual(near, { far: { scale: 0.85 }, near: { scale: 1.5 } });
});

test("remove and move ignore locked elements", () => {
  assert.equal(applyEdit(layout, { type: "remove", id: asset.id }, [asset.id]), layout);
  assert.equal(
    applyEdit(layout, { type: "move", id: asset.id, delta: { x: 1, y: 1 } }, [asset.id]),
    layout,
  );
});

test("worldToFrame and frameToWorldDelta round-trip within 0.01", () => {
  const frame = { left: -322, top: 48, width: 1750, height: 512 };
  const px = worldToFrame({ x: 13.7, y: 52.4 }, frame);
  const point = frameToWorldDelta(px.x - frame.left, px.y - frame.top, frame);
  assert.ok(Math.abs(point.x - 13.7) < 0.01);
  assert.ok(Math.abs(point.y - 52.4) < 0.01);
});

test("add upload element derives id itch-<sha8> and suffixes on clash", () => {
  const sha = "ab12cd34" + "0".repeat(56);
  assert.equal(uploadElementId([], sha), "itch-ab12cd34");
  assert.equal(uploadElementId([{ id: "itch-ab12cd34" }], sha), "itch-ab12cd34-2");
  assert.equal(
    uploadElementId([{ id: "itch-ab12cd34" }, { id: "itch-ab12cd34-2" }], sha),
    "itch-ab12cd34-3",
  );
});

test("validateSnapshot rejects an upload element with an unconfirmed or restrictive credit", () => {
  const sha = "f".repeat(64);
  const credit = {
    packId: "pack",
    pack: "Pack",
    image: "tree.png",
    originalHash: sha,
    width: 2,
    height: 2,
    source: "https://creator.itch.io/pack",
    creator: "Creator",
    license: "CC0",
    licenseLink: "https://creativecommons.org/publicdomain/zero/1.0/",
    attribution: "None",
    evidence: "a".repeat(64),
    confirmed: true,
  };
  const upload = {
    sha256: sha,
    key: "k",
    url: "https://app.ufs.sh/f/k",
    width: 2,
    height: 2,
    footprint: { x1: 0, y1: 1, x2: 2, y2: 2 },
    credit,
  };
  const element = {
    id: "itch-ffffffff",
    kind: "asset",
    plane: "floor",
    routeId: "upload",
    asset: sha + ".png",
    x: 45,
    y: 40,
    scale: 1,
    upload,
  };
  const with_ = (changes) => ({
    ...layout,
    elements: [{ ...element, upload: { ...upload, credit: { ...credit, ...changes } } }],
  });
  assert.equal(validateSnapshot("main", with_({})), undefined);
  assert.notEqual(validateSnapshot("main", with_({ confirmed: false })), undefined);
  assert.notEqual(
    validateSnapshot("main", with_({ license: "CC BY-NC 4.0", licenseLink: undefined })),
    undefined,
  );
});

test("a collision box of its own is added, moved, resized and removed", () => {
  const box = newObstacle(layout.elements, { x1: 20, y1: 86, x2: 24, y2: 88 });
  assert.equal(box.id, "box-1");
  assert.equal(newObstacle([box], { x1: 0, y1: 0, x2: 1, y2: 1 }).id, "box-2");
  const added = applyEdit(layout, { type: "add", element: box });
  assert.equal(validateSnapshot("main", { ...added, elements: [box] }), undefined);
  const at = (next) => next.elements.find(({ id }) => id === box.id);
  const moved = at(applyEdit(added, { type: "move", id: box.id, delta: { x: 1, y: -2 } }));
  assert.deepEqual([moved.x, moved.y, moved.width, moved.height], [21, 84, 4, 2]);
  const sized = at(applyEdit(added, { type: "box-edge", id: box.id, edge: "x1", value: 22 }));
  assert.deepEqual([sized.x, sized.width], [22, 2]);
  const thin = at(applyEdit(added, { type: "box-edge", id: box.id, edge: "x2", value: 0 }));
  assert.ok(thin.width > 0);
  assert.equal(at(applyEdit(added, { type: "remove", id: box.id })), undefined);
});
