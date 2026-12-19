import type { AssetElement, Point } from "../../../engine-bridge/layout-types";
import type { LayoutEdit } from "./layout-edit";
type Size = { width: number; height: number };
export type Box = Point & Size;
export type LayerBox = Box & { asset: AssetElement; natural: Size };
export function enclosing(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((b) => b.x)),
    y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}
export function intersects(a: Box, b: Box) {
  return (
    a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y
  );
}
// Project the same centered scale, skew and rotation as the game, in world units.
export function layerBox(asset: AssetElement, natural: Size, scene: Size): LayerBox {
  const w = (asset.width ?? natural.width) * asset.scale,
    h = (asset.height ?? natural.height) * asset.scale;
  const radians = ((asset.rotate ?? 0) * Math.PI) / 180,
    c = Math.cos(radians),
    s = Math.sin(radians),
    k = Math.tan(((asset.skew ?? 0) * Math.PI) / 180);
  const sy = asset.stretchY ?? 1;
  const width = (100 * (Math.abs(c) * w + Math.abs(c * k - s) * sy * h)) / scene.width;
  const height = (100 * (Math.abs(s) * w + Math.abs(s * k + c) * sy * h)) / scene.height;
  return {
    asset,
    natural,
    x: asset.x + (50 * w) / scene.width - width / 2,
    y: asset.y + (50 * h) / scene.height - height / 2,
    width,
    height,
  };
}
export function translate(assets: AssetElement[], delta: Point): LayoutEdit {
  const limit = (axis: "x" | "y") =>
    Math.min(
      Math.max(delta[axis], ...assets.map((a) => -20 - a[axis])),
      ...assets.map((a) => 120 - a[axis]),
    );
  const shift = { x: limit("x"), y: limit("y") };
  return { type: "batch", edits: assets.map(({ id }) => ({ type: "move", id, delta: shift })) };
}
export function arrange(
  boxes: LayerBox[],
  axis: "x" | "y",
  mode: "start" | "center" | "end" | "distribute" | "space",
  spacing = 0,
): LayoutEdit {
  const size = axis === "x" ? "width" : "height";
  const extent = enclosing(boxes);
  if (!extent || boxes.length < 2) return { type: "batch", edits: [] };
  const gap =
    mode === "space"
      ? spacing
      : (extent[size] - boxes.reduce((n, b) => n + b[size], 0)) / (boxes.length - 1);
  let cursor = extent[axis];
  const edits = [...boxes]
    .sort((a, b) => a[axis] - b[axis])
    .map((b) => {
      const target =
        mode === "space" || mode === "distribute"
          ? cursor
          : extent[axis] +
            (extent[size] - b[size]) * (mode === "center" ? 0.5 : mode === "end" ? 1 : 0);
      cursor += b[size] + gap;
      return {
        type: "move" as const,
        id: b.asset.id,
        delta: { x: 0, y: 0, [axis]: target - b[axis] },
      };
    });
  return { type: "batch", edits };
}
export function matchSize(boxes: LayerBox[], axis: "width" | "height" | "both"): LayoutEdit {
  const first = boxes[0]!;
  return {
    type: "batch",
    edits: boxes.slice(1).map(({ asset, natural }) => {
      const fields: Partial<AssetElement> = {};
      if (axis !== "height")
        fields.width =
          ((first.asset.width ?? first.natural.width) * first.asset.scale) / asset.scale;
      if (axis !== "width")
        fields.height =
          ((first.asset.height ?? first.natural.height) *
            first.asset.scale *
            (first.asset.stretchY ?? 1)) /
          (asset.scale * (asset.stretchY ?? 1));
      return { type: "asset", id: asset.id, natural, fields };
    }),
  };
}
