import type { AssetElement, Point } from "../../../engine-bridge/layout-types";
import type { LayerBox } from "./selection.ts";
import { enclosing } from "./selection.ts";
import type { Size } from "./camera";
import type { LayoutEdit } from "./layout-edit";

export const handles = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
export type Handle = (typeof handles)[number];
export type Modifiers = { shift: boolean; alt: boolean };
export function direction(handle: Handle) {
  return {
    x: handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0,
    y: handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0,
  };
}
const rad = Math.PI / 180;
function rotate(p: Point, deg: number) {
  const c = Math.cos(deg * rad),
    s = Math.sin(deg * rad);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}
export function normalizeAngle(deg: number) {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}
function pixelBox(b: LayerBox, size: Size) {
  const a = b.asset,
    w = (a.width ?? b.natural.width) * a.scale,
    h = (a.height ?? b.natural.height) * a.scale;
  return {
    x: (a.x * size.width) / 100 + w / 2,
    y: (a.y * size.height) / 100 + h / 2,
    width: w,
    height: h * (a.stretchY ?? 1),
  };
}
// Single selections follow the asset's axes. Groups use a scene-aligned envelope.
export function transformFrame(boxes: LayerBox[], size: Size) {
  if (boxes.length === 1) {
    const b = boxes[0]!;
    return { ...pixelBox(b, size), angle: b.asset.rotate ?? 0, skew: b.asset.skew ?? 0 };
  }
  const b = enclosing(boxes)!;
  return {
    x: ((b.x + b.width / 2) * size.width) / 100,
    y: ((b.y + b.height / 2) * size.height) / 100,
    width: (b.width * size.width) / 100,
    height: (b.height * size.height) / 100,
    angle: 0,
    skew: 0,
  };
}
export function resize(
  boxes: LayerBox[],
  size: Size,
  handle: Handle,
  delta: Point,
  keys: Modifiers,
): LayoutEdit {
  const f = transformFrame(boxes, size),
    dir = direction(handle),
    skew = Math.tan(f.skew * rad);
  const local = rotate(delta, -f.angle);
  const dx = (local.x - skew * local.y) * (keys.alt ? 2 : 1),
    dy = local.y * (keys.alt ? 2 : 1);
  let sx = 1 + (dir.x * dx) / f.width,
    sy = 1 + (dir.y * dy) / f.height;
  const free = keys.shift || (boxes.length === 1 && boxes[0]!.asset.sizing === "stretch");
  if (!free) {
    const ratio =
      dir.x && dir.y
        ? (sx * f.width ** 2 + sy * f.height ** 2) / (f.width ** 2 + f.height ** 2)
        : dir.x
          ? sx
          : sy;
    sx = sy = Math.max(1 / f.width, 1 / f.height, ratio);
  } else {
    sx = dir.x ? Math.max(1 / f.width, sx) : 1;
    sy = dir.y ? Math.max(1 / f.height, sy) : 1;
  }
  const y = (dir.y * f.height * (sy - 1)) / 2;
  const shift = keys.alt
    ? { x: 0, y: 0 }
    : rotate({ x: (dir.x * f.width * (sx - 1)) / 2 + skew * y, y }, f.angle);
  return {
    type: "batch",
    edits: boxes.map((b) => {
      const a = b.asset,
        p = pixelBox(b, size);
      // Add only the displacement. Avoid round-tripping an untouched axis.
      const moveX = shift.x + (p.x - f.x - p.width / 2) * (sx - 1);
      const moveY = shift.y + (p.y - f.y - p.height / (a.stretchY ?? 1) / 2) * (sy - 1);
      const fields: Partial<AssetElement> = {
        x: a.x + (moveX * 100) / size.width,
        y: a.y + (moveY * 100) / size.height,
      };
      if (sx === sy && (!a.repeat || a.repeat === "none") && !free) fields.scale = a.scale * sx;
      else {
        if (sx !== 1) fields.width = (a.width ?? b.natural.width) * sx;
        if (sy !== 1) fields.height = (a.height ?? b.natural.height) * sy;
        if (a.tile && a.repeat && a.repeat !== "none") fields.tile = a.tile / sx;
      }
      return { type: "asset", id: a.id, natural: b.natural, fields };
    }),
  };
}
export function rotation(boxes: LayerBox[], size: Size, start: Point, delta: Point, snap: boolean) {
  const f = transformFrame(boxes, size);
  const x = start.x - f.x,
    y = start.y - f.y;
  const raw = f.angle + (Math.atan2(y + delta.y, x + delta.x) - Math.atan2(y, x)) / rad;
  const angle = normalizeAngle(snap ? Math.round(raw / 15) * 15 : raw);
  const edit: LayoutEdit = {
    type: "batch",
    edits: boxes.map((b) => {
      const a = b.asset,
        p = pixelBox(b, size),
        offset = rotate({ x: p.x - f.x, y: p.y - f.y }, angle - f.angle);
      return {
        type: "asset",
        id: a.id,
        fields: {
          rotate: normalizeAngle((a.rotate ?? 0) + angle - f.angle),
          x: a.x + ((f.x + offset.x - p.x) * 100) / size.width,
          y: a.y + ((f.y + offset.y - p.y) * 100) / size.height,
        },
      };
    }),
  };
  return { angle, edit };
}
// Drawn rectangles are stored in world units. Use the authored size when a
// dimension first becomes explicit; subsequent resizes can use the saved size.
export function followBox(
  before: AssetElement,
  after: AssetElement,
  natural?: Size,
  sceneHeight?: number,
) {
  const obstacle = before.obstacle;
  if (obstacle?.box !== "drawn" || obstacle.detached || after.obstacle !== obstacle) return after;
  const w = before.width ?? natural?.width,
    h = before.height ?? natural?.height;
  const sx = (after.scale / before.scale) * (w ? (after.width ?? w) / w : 1);
  const sy =
    ((after.scale / before.scale) * (h ? (after.height ?? h) / h : 1) * (after.stretchY ?? 1)) /
    (before.stretchY ?? 1);
  if (sx === 1 && sy === 1 && after.x === before.x && after.y === before.y) return after;
  const r = obstacle.rect;
  // Stretch Y acts around the image centre, whereas scale changes its layout size.
  const pivot = h && sceneHeight ? (h * before.scale * 50) / sceneHeight : 0;
  const correction = pivot * (1 - (after.stretchY ?? 1) / (before.stretchY ?? 1));
  const x = (n: number) => (sx === 1 && before.x === after.x ? n : after.x + (n - before.x) * sx),
    y = (n: number) =>
      sy === 1 && before.y === after.y ? n : after.y + (n - before.y) * sy + correction;
  return {
    ...after,
    obstacle: { ...obstacle, rect: { x1: x(r.x1), x2: x(r.x2), y1: y(r.y1), y2: y(r.y2) } },
  };
}
