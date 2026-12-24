import type { AssetElement } from "../../../engine-bridge/layout-types";
import type { Size } from "./camera";

type SizeFields = Partial<Pick<AssetElement, "scale" | "width" | "height" | "stretchY" | "tile">>;

/** A number changed the size. What stands on the floor keeps its feet there, what hangs keeps its centre. */
export function sizeInPlace(a: AssetElement, natural: Size, scene: Size, fields: SizeFields) {
  const anchor = (e: AssetElement) => {
    const height = (e.height ?? natural.height) * e.scale;
    const x = ((e.width ?? natural.width) * e.scale) / 2;
    return { x, y: (height + (e.plane === "floor" ? height * (e.stretchY ?? 1) : 0)) / 2 };
  };
  const before = anchor(a);
  const after = anchor({ ...a, ...fields });
  return {
    ...fields,
    x: a.x + ((before.x - after.x) * 100) / scene.width,
    y: a.y + ((before.y - after.y) * 100) / scene.height,
  };
}
/** Width or height typed in pixels. Linked sides keep their ratio. */
export function sideFields(
  a: AssetElement,
  natural: Size,
  side: "width" | "height",
  px: number,
): SizeFields {
  const stretch = side === "height" ? (a.stretchY ?? 1) : 1;
  const own = (a[side] ?? natural[side]) * a.scale * stretch;
  const ratio = Math.max(1, px) / own;
  const linked = a.sizing !== "stretch";
  const tiled = !!a.repeat && a.repeat !== "none";
  if (linked && !tiled) return { scale: a.scale * ratio };
  const other = side === "width" ? "height" : "width";
  return {
    [side]: (a[side] ?? natural[side]) * ratio,
    ...(linked ? { [other]: (a[other] ?? natural[other]) * ratio } : {}),
    ...(a.tile && side === "width" ? { tile: a.tile / ratio } : {}),
  };
}
