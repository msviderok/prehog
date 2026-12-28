import { followBox } from "./transforms.ts";
import { obstacleRect } from "../../../engine-bridge/layout-types.ts";
import type {
  AssetElement,
  EncounterElement,
  FloorEdges,
  ObstacleElement,
  Perspective,
  Point,
  Rect,
  Snapshot,
} from "../../../engine-bridge/layout-types";

export type Selection = string | null;
type Element = AssetElement | EncounterElement | ObstacleElement;
type BoxEdge = keyof Rect;
type Anchor = keyof Perspective;

type SelectionEdit =
  | { type: "move"; id: string; delta: Point }
  | { type: "remove"; id: string }
  | {
      type: "asset";
      id: string;
      natural?: { width: number; height: number };
      sceneHeight?: number;
      fields: Partial<Omit<AssetElement, "kind" | "id">>;
    };

export type LayoutEdit =
  | SelectionEdit
  | { type: "batch"; edits: SelectionEdit[] }
  | { type: "rename"; id: string; name: string }
  | { type: "order"; id: string; target: string }
  | { type: "replace"; element: AssetElement }
  | { type: "add"; element: Element }
  | { type: "encounter"; id: string; code: string }
  | { type: "trigger"; id: string; axis: "x" | "y"; span: number }
  | { type: "obstacle"; id: string; mode: "off" | "sprite" | "drawn"; sprite?: Rect }
  | { type: "box"; id: string; rect: Rect }
  | { type: "box-edge"; id: string; edge: BoxEdge; value: number; initial?: Rect }
  | { type: "edge"; edge: keyof FloorEdges; value: number }
  | { type: "flat"; value: boolean }
  | { type: "spawn"; point: Point }
  | { type: "anchor"; anchor: Anchor; value: number }
  | { type: "reset-perspective" };

export const defaultPerspective: Perspective = {
  far: { scale: 0.85 },
  near: { scale: 1 },
};
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const tenth = (value: number) => Math.round(value * 10) / 10;

export function spriteToDrawn(box: Rect): { box: "drawn" } & Rect {
  const x1 = tenth(box.x1);
  const y1 = tenth(box.y1);
  return {
    box: "drawn",
    x1,
    y1,
    x2: Math.max(tenth(box.x2), tenth(x1 + 0.1)),
    y2: Math.max(tenth(box.y2), tenth(y1 + 0.1)),
  };
}

function shiftRect(rect: Rect, { x, y }: Point): Rect {
  return { x1: rect.x1 + x, y1: rect.y1 + y, x2: rect.x2 + x, y2: rect.y2 + y };
}

function editElement(element: Element, edit: LayoutEdit): Element {
  if (edit.type === "rename") {
    const next = { ...element };
    if (edit.name.trim()) next.name = edit.name.trim().slice(0, 100);
    else delete next.name;
    return next;
  }
  if (edit.type === "move") {
    const marker = element.kind === "encounter";
    const min = marker ? 0 : -20;
    const max = marker ? 100 : 120;
    const x = clamp(element.x + edit.delta.x, min, max);
    const y = clamp(element.y + edit.delta.y, min, max);
    const delta = { x: x - element.x, y: y - element.y };
    if (element.kind === "encounter")
      return { ...element, x, y, trigger: shiftRect(element.trigger, delta) };
    if (element.kind !== "asset") return { ...element, x, y };
    const next = { ...element, x, y };
    if (next.depthY !== undefined) next.depthY = clamp(next.depthY + delta.y, 0, 100);
    if (next.obstacle?.box === "drawn" && !next.obstacle.detached)
      next.obstacle = { ...next.obstacle, rect: shiftRect(next.obstacle.rect, delta) };
    return next;
  }
  if (element.kind === "encounter") {
    if (edit.type === "encounter") return { ...element, encounter: edit.code };
    if (edit.type !== "trigger") return element;
    const span = clamp(edit.span, 1, 30) / 2;
    const trigger =
      edit.axis === "x"
        ? { ...element.trigger, x1: element.x - span, x2: element.x + span }
        : { ...element.trigger, y1: element.y - span, y2: element.y + span };
    return { ...element, trigger };
  }
  if (edit.type === "box") {
    const { x1, y1, x2, y2 } = edit.rect;
    if (element.kind === "obstacle")
      return { ...element, x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
    return { ...element, obstacle: { ...element.obstacle, box: "drawn", rect: edit.rect } };
  }
  if (edit.type === "box-edge") {
    const own = element.kind === "obstacle" ? obstacleRect(element) : null;
    const rect =
      own ??
      (element.kind === "asset" && element.obstacle?.box === "drawn"
        ? element.obstacle.rect
        : edit.initial);
    if (!rect) return element;
    const { edge, value } = edit;
    const bounds = {
      x1: [-Infinity, rect.x2 - 0.1],
      y1: [-Infinity, rect.y2 - 0.1],
      x2: [rect.x1 + 0.1, Infinity],
      y2: [rect.y1 + 0.1, Infinity],
    } as const;
    const next = { ...rect, [edge]: clamp(value, ...bounds[edge]) };
    return editElement(element, { type: "box", id: element.id, rect: next });
  }
  if (element.kind === "obstacle") return element;
  if (edit.type === "asset") {
    const next = { ...element, ...edit.fields };
    if (next.plane === "backdrop") delete next.obstacle;
    if (next.depthY == null || next.plane === "backdrop") delete next.depthY;
    if (edit.fields.repeat === "none" || !next.tile) delete next.tile;
    return followBox(element, next, edit.natural, edit.sceneHeight);
  }
  if (edit.type === "obstacle" && element.plane === "floor") {
    const next = { ...element };
    if (edit.mode === "off") delete next.obstacle;
    if (edit.mode === "sprite") next.obstacle = { box: "sprite" };
    if (edit.mode === "drawn" && edit.sprite) {
      const { box, ...rect } = spriteToDrawn(edit.sprite);
      next.obstacle = { box, rect };
    }
    return next;
  }
  return element;
}

/** `box-1`, `box-2`…: the name in Scenery comes from it. */
export function newObstacle(elements: readonly { id: string }[], rect: Rect): ObstacleElement {
  let n = 1;
  while (elements.some(({ id }) => id === "box-" + n)) n++;
  return {
    kind: "obstacle",
    id: "box-" + n,
    x: rect.x1,
    y: rect.y1,
    width: rect.x2 - rect.x1,
    height: rect.y2 - rect.y1,
  };
}

export function applyEdit(
  snapshot: Snapshot,
  edit: LayoutEdit,
  locked: readonly string[] = [],
): Snapshot {
  if (!("scene" in snapshot)) {
    if (edit.type === "reset-perspective") return defaultPerspective;
    if (edit.type !== "anchor") return snapshot;
    const { anchor, value } = edit;
    return { ...snapshot, [anchor]: { scale: clamp(value, 0.5, 1.5) } };
  }
  if (edit.type === "batch") {
    // Each selection command addresses each asset once. Keep pointer previews linear.
    const byId = new Map(edit.edits.map((step) => [step.id, step]));
    const protectedIds = new Set(locked);
    return {
      ...snapshot,
      elements: snapshot.elements.flatMap((element) => {
        const step = byId.get(element.id);
        if (!step || protectedIds.has(element.id)) return element;
        return step.type === "remove" ? [] : editElement(element, step);
      }),
    };
  }
  if (edit.type === "order") {
    const elements = [...snapshot.elements];
    const index = (id: string) =>
      elements.findIndex(
        (a) => a.id === id && a.kind === "asset" && a.plane === "backdrop" && !locked.includes(id),
      );
    const from = index(edit.id),
      to = index(edit.target);
    if (from < 0 || to < 0 || from === to) return snapshot;
    elements.splice(to, 0, ...elements.splice(from, 1));
    return { ...snapshot, elements };
  }
  if (edit.type === "replace") {
    if (locked.includes(edit.element.id)) return snapshot;
    return {
      ...snapshot,
      elements: snapshot.elements.map((a) =>
        a.kind === "asset" && a.id === edit.element.id ? edit.element : a,
      ),
    };
  }
  if (edit.type === "add") {
    if (
      snapshot.elements.some(({ id }) => id === edit.element.id) ||
      locked.includes(edit.element.id)
    )
      return snapshot;
    return { ...snapshot, elements: [...snapshot.elements, edit.element] };
  }
  if ("id" in edit) {
    if (locked.includes(edit.id)) return snapshot;
    return {
      ...snapshot,
      elements:
        edit.type === "remove"
          ? snapshot.elements.filter(({ id }) => id !== edit.id)
          : snapshot.elements.map((element) =>
              element.id === edit.id ? editElement(element, edit) : element,
            ),
    };
  }

  const floor = { ...snapshot.floor };
  if (edit.type === "flat") floor.bottom = edit.value ? floor.top : Math.min(100, floor.top + 10);
  if (edit.type === "edge") {
    const { edge, value } = edit;
    const flat = floor.top === floor.bottom;
    if (edge === "left") {
      const span = floor.right >= 2.1 ? 2.1 : 0.1;
      floor.left = clamp(value, 0, Math.max(0, floor.right - span));
    }
    if (edge === "right") {
      const span = floor.left <= 97.9 ? 2.1 : 0.1;
      floor.right = clamp(value, Math.min(100, floor.left + span), 100);
    }
    if (edge === "top") {
      floor.top = clamp(value, 0, flat ? 100 : floor.bottom);
      if (flat) floor.bottom = floor.top;
    }
    if (edge === "bottom") floor.bottom = clamp(value, floor.top, 100);
  }
  if (edit.type !== "spawn" && edit.type !== "edge" && edit.type !== "flat") return snapshot;
  const point = edit.type === "spawn" ? edit.point : snapshot.spawn;
  return {
    ...snapshot,
    floor,
    spawn: {
      x: clamp(point.x, floor.left, floor.right),
      y: clamp(point.y, floor.top, floor.bottom),
    },
  };
}

/** Readable, stable id for an uploaded itch.io image: itch-<first 8 of sha256>, suffixed -2, -3… on clash. */
export function uploadElementId(elements: readonly { id: string }[], sha256: string) {
  const base = "itch-" + sha256.slice(0, 8);
  let id = base;
  for (let n = 2; elements.some((element) => element.id === id); n++) id = `${base}-${n}`;
  return id;
}

export function worldToFrame(point: Point, frame: DOMRect): Point {
  return {
    x: frame.left + (point.x * frame.width) / 100,
    y: frame.top + (point.y * frame.height) / 100,
  };
}

export function frameToWorldDelta(dx: number, dy: number, frame: DOMRect): Point {
  return { x: (dx / frame.width) * 100, y: (dy / frame.height) * 100 };
}
