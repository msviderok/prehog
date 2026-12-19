import type { AssetElement, Point, UploadSource } from "../../../engine-bridge/layout-types";
import type { Asset } from "../library-data";
import type { Size } from "./camera";
import type { Box } from "./selection";

export type Source = Size & {
  src: string;
  name: string;
  routeId: string;
  upload?: UploadSource;
  itch?: Asset;
};
export type SnapOptions = { grid: boolean; objects: boolean; pixels: boolean; step: number };
export type Targets = { x: number[]; y: number[] };
export type Guide = {
  axis: "x" | "y";
  value: number;
  kind: "align" | "grid" | "pixel";
  distance: number;
};
export type Result = { point: Point; guides: Guide[] };
export function features(box: Box): Targets {
  return {
    x: [box.x, box.x + box.width / 2, box.x + box.width],
    y: [box.y, box.y + box.height / 2, box.y + box.height],
  };
}
// All inputs are world units. Convert the tolerance and grid per axis, once.
export function snap(
  anchor: Point,
  moving: Targets,
  targets: Targets,
  size: Size,
  zoom: number,
  options: SnapOptions,
  bypass = false,
): Result {
  const point = { ...anchor },
    guides: Guide[] = [];
  if (bypass) return { point, guides };
  for (const axis of ["x", "y"] as const) {
    const unit = (axis === "x" ? size.width : size.height) / 100;
    let best: Guide | undefined;
    if (options.objects) {
      for (const v of moving[axis])
        for (const t of targets[axis]) {
          const distance = (t - v) * unit;
          if (
            Math.abs(distance) * zoom <= 5 &&
            (!best || Math.abs(distance) < Math.abs(best.distance))
          )
            best = { axis, value: t, kind: "align", distance };
        }
    }
    if (!best && (options.grid || options.pixels)) {
      const step = options.grid ? options.step : 1;
      const value = Math.round((anchor[axis] * unit) / step) * step;
      best = {
        axis,
        value: value / unit,
        kind: options.grid ? "grid" : "pixel",
        distance: value - anchor[axis] * unit,
      };
    }
    if (best) {
      point[axis] += best.distance / unit;
      guides.push(best);
    }
  }
  return { point, guides };
}
export function uploadedName(upload: UploadSource) {
  const ext = upload.credit.crop
    ? "png"
    : (upload.credit.image
        .match(/\.(png|jpe?g|webp)$/i)?.[1]
        ?.toLowerCase()
        .replace("jpeg", "jpg") ?? "png");
  return upload.sha256 + "." + ext;
}
export function replaceImage(target: AssetElement, source: Source): AssetElement {
  const next = { ...target, routeId: source.routeId, asset: source.name };
  if (source.upload) next.upload = source.upload;
  else delete next.upload;
  return next;
}
export function newAsset(
  source: Source,
  plane: AssetElement["plane"],
  anchor: Point,
  size: Size,
  id: string,
): AssetElement {
  const scale = source.routeId === "upload" ? 1 : 0.3;
  return {
    id,
    kind: "asset",
    plane,
    routeId: source.routeId,
    asset: source.name,
    scale,
    x: anchor.x - (source.width * scale * 50) / size.width,
    y: anchor.y - (source.height * scale * (plane === "floor" ? 100 : 50)) / size.height,
    ...(source.upload && { upload: source.upload }),
  };
}
