import type { AssetElement, Point, Layout } from "../../../engine-bridge/layout-types";
import type { Size } from "./camera";
import { enclosing, layerBox } from "./selection.ts";
import { validateSnapshot } from "../../../engine-bridge/layout-types.ts";

const key = "prehog.engine.clipboard.v1";
export function copies(
  items: AssetElement[],
  delta: Point,
  ids = items.map(() => crypto.randomUUID()),
) {
  return items.map((a, i) => {
    const next = {
      ...a,
      id: ids[i]!,
      behaviour: a.behaviour ?? a.id,
      x: a.x + delta.x,
      y: a.y + delta.y,
    };
    if (a.obstacle?.box === "drawn") {
      const r = a.obstacle.rect;
      next.obstacle = {
        ...a.obstacle,
        rect: { x1: r.x1 + delta.x, x2: r.x2 + delta.x, y1: r.y1 + delta.y, y2: r.y2 + delta.y },
      };
    }
    return next;
  });
}
export function createClipboard() {
  let memory: AssetElement[] = [];
  let previous: { ids: string[]; offset: Point; start: Point } | undefined;
  function copy(items: AssetElement[]) {
    if (!items.length) return;
    memory = structuredClone(items);
    try {
      sessionStorage.setItem(key, JSON.stringify(memory));
    } catch {}
  }
  function read(layout: Layout): AssetElement[] {
    if (memory.length) return memory;
    try {
      const items = JSON.parse(sessionStorage.getItem(key) ?? "[]");
      if (
        Array.isArray(items) &&
        items.every((i) => i?.kind === "asset") &&
        !validateSnapshot(layout.scene, { ...layout, elements: items }, true)
      )
        return items;
    } catch {}
    return [];
  }
  function offset(items: AssetElement[], size: Size, step: number) {
    if (
      previous &&
      previous.ids.length === items.length &&
      items.every((a, i) => previous!.ids[i] === a.id)
    )
      return {
        x: previous.offset.x + (items[0]!.x - previous.start.x),
        y: previous.offset.y + (items[0]!.y - previous.start.y),
      };
    return { x: (step * 100) / size.width, y: (step * 100) / size.height };
  }
  function remember(items: AssetElement[], delta: Point) {
    if (items.length)
      previous = {
        ids: items.map((a) => a.id),
        offset: delta,
        start: { x: items[0]!.x, y: items[0]!.y },
      };
  }
  return { copy, read, offset, remember, reset: () => (previous = undefined) };
}
export function pasteOffset(
  items: AssetElement[],
  target: Point,
  size: Size,
  image: (a: AssetElement) => Size | undefined,
) {
  const bounds = enclosing(
    items.map((a) => layerBox(a, a.upload ?? image(a) ?? { width: 1, height: 1 }, size)),
  )!;
  return { x: target.x - bounds.x - bounds.width / 2, y: target.y - bounds.y - bounds.height / 2 };
}
