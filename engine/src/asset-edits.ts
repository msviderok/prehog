import type { AssetElement, EncounterElement, Rect } from "../../engine-bridge/layout-types";
import type { LayoutEditor } from "./layout-editor";
import { sideFields, sizeInPlace } from "./logic/in-place";
import type { LayoutEdit } from "./logic/layout-edit";

export type BoxMode = "off" | "sprite" | "drawn";

/** What the settings and the bar both change about a picture. Sizes are in scene pixels. */
export function assetEdits(e: LayoutEditor, asset: () => AssetElement) {
  const scene = () => e.host.dimensions();
  const natural = () => asset().upload ?? e.layers.image(asset()) ?? { width: 1, height: 1 };
  const fields = (next: Partial<AssetElement>): LayoutEdit => ({
    type: "asset",
    id: asset().id,
    natural: natural(),
    sceneHeight: scene().height,
    fields: next,
  });
  const sized = (next: Parameters<typeof sizeInPlace>[3]) =>
    fields(sizeInPlace(asset(), natural(), scene(), next));
  const depth = () => asset().depthY ?? e.host.footY(asset());
  return {
    natural,
    fields,
    sized,
    width: () => (asset().width ?? natural().width) * asset().scale,
    height: () => (asset().height ?? natural().height) * asset().scale * (asset().stretchY ?? 1),
    side: (side: "width" | "height") => (px: number) =>
      sized(sideFields(asset(), natural(), side, px)),
    depth: () => (depth() * scene().height) / 100,
    setDepth: (px: number) => fields({ depthY: (px * 100) / scene().height }),
    box: (): BoxMode => asset().obstacle?.box ?? "off",
    setBox(mode: BoxMode) {
      const a = asset();
      const foot = e.host.footY(a);
      e.setCollision(false);
      e.edit({
        type: "obstacle",
        id: a.id,
        mode,
        sprite: e.host.footprint(a.id) ?? { x1: a.x, y1: foot - 1, x2: a.x + 1, y2: foot },
      });
    },
  };
}

/** Moves or resizes a collision box. */
export const boxEdit =
  (e: LayoutEditor, id: string, r: Rect, key: "x" | "y" | "width" | "height") =>
  (px: number): LayoutEdit => {
    const scene = e.host.dimensions();
    const value = (px * 100) / scene[key === "x" || key === "width" ? "width" : "height"];
    const rect: Rect = {
      ...r,
      ...(key === "x" && { x1: value, x2: value + r.x2 - r.x1 }),
      ...(key === "y" && { y1: value, y2: value + r.y2 - r.y1 }),
      ...(key === "width" && { x2: r.x1 + value }),
      ...(key === "height" && { y2: r.y1 + value }),
    };
    return { type: "box", id, rect };
  };

export const triggerEdit =
  (e: LayoutEditor, item: EncounterElement, axis: "x" | "y") =>
  (px: number): LayoutEdit => ({
    type: "trigger",
    id: item.id,
    axis,
    span: (px * 100) / e.host.dimensions()[axis === "x" ? "width" : "height"],
  });
