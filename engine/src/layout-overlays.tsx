/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createPlacement } from "./placement";
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { ArrowRight, Play, X } from "lucide";
import { label } from "./logic/shortcuts";
import {
  obstacleRect,
  type AssetElement,
  type ObstacleElement,
  type FloorEdges,
  type Point,
  type Rect,
} from "../../engine-bridge/layout-types";
import type { EditorCamera } from "./camera";
import { edgeVelocity } from "./logic/camera";
import type { EngineHost } from "./host";
import type { LayoutEditor } from "./layout-editor";
import { elementName, titleCase } from "./scenery";
import { copies } from "./logic/clipboard";
import { createDepth, type DepthRow } from "./depth-view";
import { ObjectBar } from "./object-bar";
import { Kbd } from "./components/ui/Text";
import { Button } from "./components/ui/Button";
import { Action, ContextMenu, icon, type MenuEntry } from "./components/ui/Controls";
import { objectMenu } from "./object-menu";
import {
  handles,
  direction,
  resize,
  rotation,
  transformFrame,
  type Handle,
  type Modifiers,
} from "./logic/transforms";
import { enclosing, intersects, translate } from "./logic/selection";
import {
  applyEdit,
  frameToWorldDelta,
  newObstacle,
  worldToFrame,
  type LayoutEdit,
} from "./logic/layout-edit";

const pct = (n: number) => `${n}%`;
const px = (n: number) => `${n}px`;
const pointStyle = (x: number, y: number) => ({ left: pct(x), top: pct(y) });
const boxStyle = ({ x1, y1, x2, y2 }: Rect) => ({
  ...pointStyle(x1, y1),
  width: pct(x2 - x1),
  height: pct(y2 - y1),
});
const clientStyle = (r: DOMRect) => ({
  left: px(r.left),
  top: px(r.top),
  width: px(r.width),
  height: px(r.height),
});
const sameRect = (a: DOMRect | null, b: DOMRect | null) =>
  a === b ||
  (!!a && !!b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);
const samePlayers = (a: ReturnType<EngineHost["players"]>, b: ReturnType<EngineHost["players"]>) =>
  a.length === b.length &&
  a.every((player, index) => {
    const other = b[index]!;
    return (
      player.me === other.me && player.foot.x === other.foot.x && player.foot.y === other.foot.y
    );
  });
const floorEdges = ["left", "right", "top", "bottom"] as const;
const obstacleEdges = [
  ["x1", "Left"],
  ["x2", "Right"],
  ["y1", "Top"],
  ["y2", "Bottom"],
] as const;
const obstacleCorners = [
  ["x1", "y1", "Top-left", "nwse-resize"],
  ["x2", "y1", "Top-right", "nesw-resize"],
  ["x1", "y2", "Bottom-left", "nesw-resize"],
  ["x2", "y2", "Bottom-right", "nwse-resize"],
] as const;

import { FormRow, Value } from "./components/ui/Text";

function ReadoutsPanel(props: { engine: EngineHost }) {
  const [rows, setRows] = createSignal(props.engine.readouts());
  createEffect(
    () => props.engine,
    (engine) => {
      setRows(engine.readouts());
      const id = window.setInterval(() => setRows(engine.readouts()), 150);
      onCleanup(() => window.clearInterval(id));
    },
  );
  return (
    <div class="secin">
      <For each={rows()}>
        {([label, value]) => (
          <FormRow label={label}>
            <Value>{value}</Value>
          </FormRow>
        )}
      </For>
    </div>
  );
}

/** Whatever has a collision box, or is one. */
type Blocker = { item: AssetElement | ObstacleElement; rect: Rect; drawn: boolean };

export function Overlays(props: {
  camera: EditorCamera;
  engine: EngineHost;
  editor: LayoutEditor;
  /** The game as it is on a phone or a tablet. There is nothing to edit on it. */
  preview: boolean;
  paused: boolean;
  readouts: boolean;
  resume: () => void;
  /** Shows the settings of the selection. */
  open: () => void;
}) {
  const e = props.editor;
  const camera = props.camera;
  const [frame, setFrame] = createSignal(new DOMRect());
  const [clip, setClip] = createSignal(new DOMRect());
  const [selectedBounds, setSelectedBounds] = createSignal<DOMRect | null>(null);
  const [hoveredBounds, setHoveredBounds] = createSignal<DOMRect | null>(null);
  const [players, setPlayers] = createSignal<ReturnType<EngineHost["players"]>>([]);
  const [gameFrame, setGameFrame] = createSignal(new DOMRect());
  const [dialog, setDialog] = createSignal(false);
  const layers = e.layers;
  /** Where the hedgehog stands, while somebody looks at the depth. */
  const [hogDepth, setHogDepth] = createSignal<number | null>(null);
  /** An encounter or a collision box. */
  const [otherBounds, setOtherBounds] = createSignal<DOMRect | null>(null);
  const [lockedBounds, setLockedBounds] = createSignal<DOMRect | null>(null);
  const [cloneIds, setCloneIds] = createSignal<string[]>([]);
  const oriented = createMemo(() =>
    layers.boxes().length === 1 ? transformFrame(layers.boxes(), e.host.dimensions()) : null,
  );
  const placement = createPlacement(e, camera, frame, clip, () => props.preview);
  const [marquee, setMarquee] = createSignal<DOMRect | null>(null);
  const [picker, setPicker] = createSignal<{ x: number; y: number; ids: string[] } | null>(null);
  const style = document.createElement("style");
  document.head.append(style);
  const live = () => e.scene() === camera.home();
  const depth = createDepth(e, props.engine, frame, clip, () => {
    const at = props.engine.player();
    return hogDepth() === null ? null : { depth: hogDepth()!, x: at.x };
  });
  createEffect(
    () => ({
      hidden: layers.flags().hidden.slice(),
      hover: e.hovered(),
      replace: placement.replacing(),
      preview: props.preview,
      root: live() ? "[data-scene]" : '[data-board-scene="' + e.scene() + '"]',
      // Follows the rows, and is written together with the rest.
      rows: depth.rows(),
      mode: e.depth(),
    }),
    ({ hidden, hover, preview, replace, root }) => {
      const selector = (id: string) => root + ' [data-layout-id="' + CSS.escape(id) + '"]';
      style.textContent = preview
        ? ""
        : hidden.map((id) => selector(id) + "{visibility:hidden!important}").join("") +
          (replace ? selector(replace) + "{opacity:0!important}" : "") +
          (hover && layers.eligible(hover)
            ? selector(hover) +
              "::before{opacity:1!important}" +
              // Pieces that are drawn in parts have an outline of their own.
              selector(hover) +
              " .outline-lines{opacity:1!important;visibility:visible!important}"
            : "") +
          depth.paint(selector, root);
    },
  );
  onCleanup(() => style.remove());
  const worldAt = (event: MouseEvent) => ({
    x: ((event.clientX - frame().left) * 100) / frame().width,
    y: ((event.clientY - frame().top) * 100) / frame().height,
  });
  function boxesAt(event: MouseEvent) {
    const at = worldAt(event);
    return obstacles().filter(
      ({ rect }) => at.x >= rect.x1 && at.x <= rect.x2 && at.y >= rect.y1 && at.y <= rect.y2,
    );
  }
  function hits(event: MouseEvent) {
    const own = boxesAt(event).filter(({ item }) => item.kind === "obstacle");
    return [
      ...own.map(({ item }) => item.id).reverse(),
      ...e.host.elementsAt(event.clientX, event.clientY).filter(layers.eligible),
    ];
  }
  /** What is on top, if it is locked. */
  function lockedAt(event: MouseEvent) {
    const { hidden, locked } = layers.flags();
    if (boxesAt(event).some(({ item }) => item.kind === "obstacle")) return null;
    const top = e.host.elementsAt(event.clientX, event.clientY).find((id) => !hidden.includes(id));
    return top && locked.includes(top) ? top : null;
  }
  function menu(event: MouseEvent) {
    event.preventDefault();
    if (e.depth() === "tilt") return;
    const ids = hits(event);
    if (!ids.length) return setPicker(null);
    if (!ids.some((id) => layers.ids().includes(id) || e.selection() === id)) layers.pick(ids[0]!);
    setPicker({ x: event.clientX, y: event.clientY, ids });
  }
  let drag: AbortController | undefined;
  let finishDrag: (() => void) | undefined;
  e.interaction.cancel = () => {
    if (finishDrag) {
      finishDrag();
      return true;
    }
    if (picker()) {
      setPicker(null);
      return true;
    }
    return false;
  };
  /** An object in the window. Not everything has an element of its own. */
  function boundsOf(id: string) {
    const item = e.elements().find((element) => element.id === id);
    if (!item) return null;
    if (item.kind === "asset") return props.engine.bounds(id);
    const rect = item.kind === "obstacle" ? obstacleRect(item) : item.trigger;
    const f = props.engine.host.frame();
    return new DOMRect(
      f.left + (rect.x1 * f.width) / 100,
      f.top + (rect.y1 * f.height) / 100,
      ((rect.x2 - rect.x1) * f.width) / 100,
      ((rect.y2 - rect.y1) * f.height) / 100,
    );
  }
  const around = (ids: readonly string[]) => {
    const box = enclosing(ids.flatMap((id) => boundsOf(id) ?? []));
    return box ? new DOMRect(box.x, box.y, box.width, box.height) : null;
  };
  let animation: number;
  let disposed = false;
  function update() {
    if (disposed) return;
    camera.sync();
    const playersNow = props.preview ? [] : props.engine.players();
    const nextFrame = props.engine.host.frame();
    const nextClip = props.engine.clip();
    const item = e.selected();
    const ids = cloneIds().length ? cloneIds() : layers.ids();
    const union =
      item?.kind === "asset" ? enclosing(ids.flatMap((id) => props.engine.bounds(id) ?? [])) : null;
    const orientedBox = oriented();
    const z = nextFrame.width / e.host.dimensions().width;
    const bounds = union ? new DOMRect(union.x, union.y, union.width, union.height) : null;
    if (bounds && orientedBox) {
      bounds.x += (bounds.width - orientedBox.width * z) / 2;
      bounds.y += (bounds.height - orientedBox.height * z) / 2;
      bounds.width = orientedBox.width * z;
      bounds.height = orientedBox.height * z;
    }
    const hoveredId = e.hovered();
    const hovered =
      hoveredId && hoveredId !== item?.id
        ? e.elements().find((element) => element.id === hoveredId)
        : undefined;
    const hoverBounds = hovered?.kind === "asset" ? props.engine.bounds(hovered.id) : null;
    const locked = around(e.lockedPick());
    setLockedBounds((previous) => (sameRect(previous, locked) ? previous : locked));
    const other = item && item.kind !== "asset" ? around([item.id]) : null;
    setOtherBounds((previous) => (sameRect(previous, other) ? previous : other));
    const me = e.depth() && !props.preview ? props.engine.player() : null;
    setHogDepth(me?.scene === e.scene() ? Math.round(me.y * 10) / 10 : null);
    const nextPlayers = e.visibleOverlays().Floor ? playersNow : [];
    const nextGame =
      document.querySelector("[data-game-frame]")?.getBoundingClientRect() ?? nextClip;
    setFrame((previous) => (sameRect(previous, nextFrame) ? previous : nextFrame));
    setClip((previous) => (sameRect(previous, nextClip) ? previous : nextClip));
    setSelectedBounds((previous) => (sameRect(previous, bounds) ? previous : bounds));
    setHoveredBounds((previous) => (sameRect(previous, hoverBounds) ? previous : hoverBounds));
    setPlayers((previous) => (samePlayers(previous, nextPlayers) ? previous : nextPlayers));
    setGameFrame((previous) => (sameRect(previous, nextGame) ? previous : nextGame));
    setDialog(props.engine.asking() === "dialog");
    animation = requestAnimationFrame(update);
  }
  queueMicrotask(update);
  onCleanup(() => {
    disposed = true;
    e.interaction.cancel = () => false;
    finishDrag?.();
    cancelAnimationFrame(animation);
  });

  /** A click on one of several selects only that one. The second click of two takes it back. */
  let narrowed: { ids: string[]; at: number } | undefined;
  function open(event: MouseEvent) {
    if (e.drawing() || e.depth() === "tilt" || event.shiftKey || event.metaKey || event.ctrlKey)
      return;
    const target = event.target as Element;
    if (target.closest(".street,.lo-seek,.lo-scene:not([data-active]),.depth-list")) return;
    if (!hits(event).length && !target.closest(".lo-pin,.lo-ov,.lo-sel")) return;
    if (narrowed && event.timeStamp - narrowed.at < 700) layers.choose(narrowed.ids);
    narrowed = undefined;
    props.open();
  }
  function start(
    event: PointerEvent,
    id: string | null,
    change?: (delta: Point, keys: Modifiers, bypass: boolean) => LayoutEdit,
    /** The drag makes it. Without one there is nothing. */
    adding = false,
    /** The locked object that was pressed. */
    under: string | null = null,
  ) {
    if (drag || event.button !== 0 || !frame().width || !frame().height) return;
    const original = layers.ids();
    const fresh = id && !original.includes(id);
    if (fresh) e.select(id);
    const before = fresh ? id : e.selection();
    const group = fresh ? layers.assets().filter((a) => a.id === id) : layers.selected();
    const duplicate = !!id && !change && event.altKey && group.length > 0;
    const ids = duplicate ? group.map(() => crypto.randomUUID()) : [];
    let offset = { x: 0, y: 0 };
    let keys = { alt: event.altKey, shift: event.shiftKey };
    if (!id && !event.shiftKey) e.select(null);
    const session = e.session(id === "perspective" ? "perspective" : e.scene());
    session.commit();
    const base = session.snapshot;
    if (!base) return;
    const scene = e.scene();
    const initial = frame();
    event.preventDefault();
    event.stopPropagation();
    const controller = new AbortController();
    drag = controller;
    camera.lock(true);
    let auto = 0;
    const { signal } = controller;
    let preview = base;
    let moved = false;
    let bypass = event.metaKey || event.ctrlKey;
    function modifiers(key: KeyboardEvent) {
      const next = key.metaKey || key.ctrlKey;
      if (next === bypass && keys.alt === key.altKey && keys.shift === key.shiftKey) return;
      keys = { alt: key.altKey, shift: key.shiftKey };
      bypass = next;
      if (moved && group.length) apply();
    }
    e.placement.modifiers = modifiers;
    window.addEventListener("keyup", modifiers, { signal, capture: true });
    const finish = (commit = false) => {
      if (signal.aborted) return;
      controller.abort();
      cancelAnimationFrame(auto);
      camera.lock(false);
      e.setGesture(null);
      e.placement.modifiers = () => {};
      placement.clear();
      setCloneIds([]);
      if (id && commit && session.snapshot === base && e.scene() === scene && !props.preview) {
        if (moved) {
          session.commit(preview);
          if (duplicate) {
            layers.chooseAdded(ids);
            e.clipboard.remember(copies(group, offset, ids), offset);
          }
        } else if (group.length > 1) {
          narrowed = { ids: original, at: event.timeStamp };
          e.select(id);
        }
        // A click beside the object's box goes back to the object.
        else if (!change && e.collision() && !boxesAt(event).some(({ item }) => item.id === id))
          e.setCollision(false);
      }
      if (adding && !(commit && moved)) e.select(null);
      if (!id) {
        const rect = marquee();
        if (commit && rect) {
          const found = layers
            .assets()
            .filter((a) => {
              const b = props.engine.bounds(a.id);
              return b && layers.eligible(a.id) && intersects(b, rect);
            })
            .map((a) => a.id);
          layers.choose(event.shiftKey ? [...original, ...found] : found);
        } else if (commit && under) e.setLockedPick([under]);
        else if (!commit && scene === e.scene() && !props.preview) layers.choose(original);
        setMarquee(null);
      }
      if (drag === controller) {
        drag = undefined;
        finishDrag = undefined;
      }
    };
    finishDrag = finish;
    let pointer = event,
      dx = 0,
      dy = 0,
      last = 0;
    function apply() {
      if (e.scene() !== scene || (id && e.selection() !== before) || props.preview) return finish();
      if (
        !moved &&
        Math.hypot(pointer.clientX - event.clientX, pointer.clientY - event.clientY) < 3
      )
        return;
      moved = true;
      if (!id) {
        const x = event.clientX - dx,
          y = event.clientY - dy;
        setMarquee(
          new DOMRect(
            Math.min(x, pointer.clientX),
            Math.min(y, pointer.clientY),
            Math.abs(x - pointer.clientX),
            Math.abs(y - pointer.clientY),
          ),
        );
        return;
      }
      const delta = frameToWorldDelta(
        pointer.clientX - event.clientX + dx,
        pointer.clientY - event.clientY + dy,
        initial,
      );
      if (duplicate && base && "scene" in base) {
        offset = placement.move(group, delta, bypass);
        preview = { ...base, elements: [...base.elements, ...copies(group, offset, ids)] };
        setCloneIds(ids);
      } else {
        const command =
          change?.(delta, keys, bypass) ?? translate(group, placement.move(group, delta, bypass));
        preview = applyEdit(base!, command, e.host.locked());
      }
      e.setGesture(preview);
    }
    function scroll(now: number) {
      auto = 0;
      if (signal.aborted) return;
      const dt = Math.min(40, now - last) / 1000;
      last = now;
      const r = clip();
      const x = edgeVelocity(pointer.clientX - r.left, r.width) * dt;
      const y = edgeVelocity(pointer.clientY - r.top, r.height - camera.foot()) * dt;
      if (!x && !y) return;
      dx += x;
      dy += y;
      camera.pan(x, y);
      apply();
      if (!signal.aborted) auto = requestAnimationFrame(scroll);
    }
    window.addEventListener(
      "pointermove",
      (next) => {
        if (next.pointerId !== event.pointerId) return;
        pointer = next;
        keys = { alt: next.altKey, shift: next.shiftKey };
        bypass = next.metaKey || next.ctrlKey;
        apply();
        if (moved && !auto) {
          last = performance.now();
          auto = requestAnimationFrame(scroll);
        }
      },
      { signal },
    );
    for (const type of ["pointerup", "pointercancel"] as const) {
      window.addEventListener(
        type,
        (end) => {
          if (end.pointerId === event.pointerId) finish(type === "pointerup");
        },
        { signal },
      );
    }
    window.addEventListener("blur", () => finish(), { signal });
  }

  function transform(event: PointerEvent, handle: Handle, turn = false) {
    const boxes = layers.boxes(),
      size = e.host.dimensions(),
      f = frame();
    if (!boxes.length) return;
    const origin = {
      x: ((event.clientX - f.left) * size.width) / f.width,
      y: ((event.clientY - f.top) * size.height) / f.height,
    };
    start(event, e.selection(), (world, keys) => {
      const delta = { x: (world.x * size.width) / 100, y: (world.y * size.height) / 100 };
      if (turn) return rotation(boxes, size, origin, delta, keys.shift).edit;
      return resize(boxes, size, handle, delta, keys);
    });
  }
  function collisionMove(event: PointerEvent, id: string, rect: Rect) {
    start(event, id, (delta, _keys, bypass) => {
      const { x, y } = placement.boxMove(rect, delta, [id], bypass);
      return {
        type: "box",
        id,
        rect: { x1: rect.x1 + x, x2: rect.x2 + x, y1: rect.y1 + y, y2: rect.y2 + y },
      };
    });
  }
  function draw(event: PointerEvent) {
    const bypass = event.metaKey || event.ctrlKey;
    const from = placement.corner(worldAt(event), [], bypass);
    const at = worldAt(event);
    const { id } = newObstacle(e.layout()?.elements ?? [], { x1: 0, y1: 0, x2: 1, y2: 1 });
    start(
      event,
      id,
      (delta, _keys, free) => {
        const to = placement.corner({ x: at.x + delta.x, y: at.y + delta.y }, [], free);
        const x = Math.min(from.x, to.x),
          y = Math.min(from.y, to.y);
        const width = Math.max(0.1, Math.abs(to.x - from.x)),
          height = Math.max(0.1, Math.abs(to.y - from.y));
        return { type: "add", element: { kind: "obstacle", id, x, y, width, height } };
      },
      true,
    );
  }
  function move(event: PointerEvent, id: string) {
    if (event.button !== 0 || !layers.eligible(id)) return;
    if (event.metaKey || event.ctrlKey) return background(event);
    if (event.shiftKey) {
      layers.pick(id, true);
      return;
    }
    const box = e.elements().find((a) => a.id === id);
    if (box?.kind === "obstacle") return collisionMove(event, id, obstacleRect(box));
    const asset = layers.assets().some((a) => a.id === id);
    start(event, id, asset ? undefined : (delta) => ({ type: "move", id, delta }));
  }
  function background(event: PointerEvent) {
    if (event.button !== 0) return;
    setPicker(null);
    if (e.drawing()) return draw(event);
    const ids = hits(event);
    const under = event.metaKey || event.ctrlKey ? null : lockedAt(event);
    if (!ids.length || under) return start(event, null, undefined, false, under);
    if (event.metaKey || event.ctrlKey) {
      const next = (ids.indexOf(e.selection() ?? "") + 1) % ids.length;
      layers.pick(ids[next]!, event.shiftKey);
    } else move(event, ids[0]!);
  }

  /** The box is changed on the canvas: on its own, or while looking at the depth. */
  const boxShown = () => e.collision() || e.depth() === "colour";
  function dragDepth(event: PointerEvent, { id, depth: from }: DepthRow) {
    if (event.button !== 0 || !layers.eligible(id)) return;
    start(event, id, ({ y }) => ({
      type: "asset",
      id,
      fields: { depthY: Math.max(0, Math.min(100, from + y)) },
    }));
  }

  const floor = () => e.layout()?.floor;
  const spawn = () => e.layout()?.spawn;
  const selected = () => e.selected();
  const obstacles = createMemo(() => {
    if (!e.visibleOverlays().Obstacles) return [];
    return e.elements().flatMap((item): Blocker[] => {
      if (item.kind === "encounter" || !layers.eligible(item.id)) return [];
      if (item.kind === "obstacle") return [{ item, rect: obstacleRect(item), drawn: true }];
      if (e.collision() && item.id === e.selection())
        return [{ item, rect: e.collisionRect(item), drawn: item.obstacle?.box === "drawn" }];
      if (item.disabled || !item.obstacle) return [];
      const rect = item.obstacle.box === "drawn" ? item.obstacle.rect : e.spriteRect(item);
      return rect ? [{ item, rect, drawn: item.obstacle.box === "drawn" }] : [];
    });
  });
  const encounters = () =>
    e
      .elements()
      .filter((item) => item.kind === "encounter")
      .filter((item) => layers.eligible(item.id));
  const state = (id: string) =>
    e.selection() === id ? "selected" : e.hovered() === id ? "hovered" : undefined;
  const tenth = (n: number) => Math.round(n * 10) / 10;
  const frameStyle = () => ({
    left: px(frame().left - clip().left),
    top: px(frame().top - clip().top),
    width: px(frame().width),
    height: px(frame().height),
  });
  function floorHandle(edge: keyof FloorEdges) {
    const f = floor();
    if (!f) return { x: 0, y: 0 };
    const visibleMiddle = frame().width
      ? (((clip().left + clip().right) / 2 - frame().left) * 100) / frame().width
      : (f.left + f.right) / 2;
    const x = Math.min(f.right, Math.max(f.left, visibleMiddle));
    return edge === "left" || edge === "right"
      ? { x: f[edge], y: (f.top + f.bottom) / 2 }
      : { x, y: f[edge] };
  }

  const barAt = () =>
    e.lockedPick().length
      ? lockedBounds()
      : selected()?.kind === "asset"
        ? selectedBounds()
        : selected()
          ? otherBounds()
          : null;
  const entries = createMemo<MenuEntry[]>(() => {
    const ids = picker()?.ids ?? [];
    const under = ids.flatMap((id) => e.elements().find((a) => a.id === id) ?? []);
    return [
      ...(under.length > 1
        ? [
            { heading: "Under the pointer" },
            ...under.map((a) => ({
              label: elementName(a),
              checked: layers.ids().includes(a.id) || e.selection() === a.id,
              enter: () => e.setHovered(a.id),
              run: (event: MouseEvent) => layers.pick(a.id, event.shiftKey),
            })),
            "line" as const,
          ]
        : []),
      ...objectMenu(e, camera),
    ];
  });
  /** What went wrong, or what takes a moment. */
  const note = () => {
    const one = e.problem();
    if (one) return { text: one.error!, retry: () => void one.retry() };
    const text = placement.message();
    return text ? { text } : null;
  };

  return (
    <>
      <Show when={!props.preview}>
        <div
          class="lo-canvas"
          data-collision={String(e.collision())}
          data-drawing={e.drawing() ? "" : undefined}
          data-far={camera.far() ? "" : undefined}
          data-dialog={dialog() ? "" : undefined}
          data-depth={e.depth() ?? undefined}
          onContextMenu={menu}
          onDblClick={open}
          onPointerMove={(event) => {
            e.trackPointer({ x: event.clientX, y: event.clientY });
            if (!drag && !picker() && e.depth() !== "tilt") {
              const target = event.target as Element;
              if (!target.closest(".depth-list")) e.setHovered(hits(event)[0] ?? null);
            }
          }}
          onPointerLeave={() => {
            e.trackPointer(undefined);
            e.setHovered(null);
          }}
          data-pan={camera.panning() || !camera.walking() ? "true" : undefined}
          style={clientStyle(clip())}
        >
          <div class="lo-shield" onPointerDown={background} />
          <For each={camera.scenes()}>
            {(scene) => {
              const active = () => scene.scene === e.scene();
              const at = () => camera.rect(scene);
              return (
                <div
                  class="lo-scene"
                  data-active={active() ? "" : undefined}
                  style={{
                    left: px(at().left),
                    top: px(at().top),
                    width: px(at().width),
                    height: px(at().height),
                  }}
                  onPointerDown={(event) => {
                    if (event.button !== 0 || active()) return;
                    event.preventDefault();
                    event.stopPropagation();
                    props.engine.activate(scene.scene);
                  }}
                >
                  <b>{titleCase(scene.scene)}</b>
                </div>
              );
            }}
          </For>
          <camera.Strip />
          <Show when={camera.pointer()}>
            {(at) => (
              <Action
                variant="bare"
                class="lo-seek"
                tip="Go to the player"
                style={{ left: px(at().left), top: px(at().top) }}
                onClick={camera.seek}
              >
                <span style={{ transform: "rotate(" + at().angle + "deg)" }}>
                  {icon(ArrowRight)}
                </span>
              </Action>
            )}
          </Show>
          <Show when={marquee()}>
            {(r) => (
              <div
                class="lo-marquee"
                style={{
                  ...clientStyle(r()),
                  left: px(r().left - clip().left),
                  top: px(r().top - clip().top),
                }}
              />
            )}
          </Show>
          <div class="lo-frame" style={frameStyle()}>
            <placement.Art />
            <For each={obstacles()}>
              {({ item, rect, drawn }) => (
                <div
                  class={`lo-ov lo-box${drawn ? " lo-drawn" : ""}`}
                  style={boxStyle(rect)}
                  data-state={state(item.id)}
                  data-asset={item.kind === "asset" ? "" : undefined}
                  onPointerDown={(event) =>
                    boxShown() && item.id === e.selection()
                      ? collisionMove(event, item.id, rect)
                      : move(event, item.id)
                  }
                />
              )}
            </For>
            <Show when={e.visibleOverlays().Floor && floor()}>
              {(edges) => (
                <>
                  <div
                    class="lo-floorbox"
                    data-flat={edges().top === edges().bottom}
                    data-state={
                      e.selection() === "floor"
                        ? "selected"
                        : e.hovered() === "floor"
                          ? "hovered"
                          : undefined
                    }
                    style={boxStyle({
                      x1: edges().left,
                      x2: edges().right,
                      y1: edges().top,
                      y2: edges().bottom,
                    })}
                  />
                  <For each={floorEdges}>
                    {(edge) => {
                      const horizontal = edge === "left" || edge === "right";
                      const position = () => floorHandle(edge);
                      const title = `${edge[0]!.toUpperCase()}${edge.slice(1)} edge`;
                      return (
                        <Show when={edge !== "bottom" || edges().top !== edges().bottom}>
                          <div
                            class={`lo-hdl ${horizontal ? "lo-x" : "lo-y"}`}
                            style={pointStyle(position().x, position().y)}
                            title={title}
                            onPointerDown={(event) => {
                              const initial = edges()[edge];
                              start(event, "floor", (delta) => ({
                                type: "edge",
                                edge,
                                value: tenth(initial + (horizontal ? delta.x : delta.y)),
                              }));
                            }}
                          />
                        </Show>
                      );
                    }}
                  </For>
                  <Show when={spawn()}>
                    {(point) => (
                      <div
                        class="lo-spawn"
                        title="Spawn"
                        style={pointStyle(point().x, point().y)}
                        onPointerDown={(event) => {
                          const initial = point();
                          start(event, "spawn", (delta) => ({
                            type: "spawn",
                            point: { x: tenth(initial.x + delta.x), y: tenth(initial.y + delta.y) },
                          }));
                        }}
                      />
                    )}
                  </Show>
                </>
              )}
            </Show>
            <Show when={e.visibleOverlays().Perspective && floor() && e.perspective()}>
              {(perspective) => (
                <For
                  each={
                    floor()?.top === floor()?.bottom
                      ? (["near"] as const)
                      : (["far", "near"] as const)
                  }
                >
                  {(anchor) => {
                    const value = () => perspective()[anchor];
                    const y = () => floor()![anchor === "far" ? "top" : "bottom"];
                    const ghost = () => props.engine.ghost();
                    const label = anchor === "far" ? "Far" : "Near";
                    return (
                      <>
                        <div
                          class={anchor === "far" ? "lo-pline" : "lo-pline lo-near"}
                          style={{ top: pct(y()) }}
                        >
                          <span style={{ left: px(Math.max(0, clip().left - frame().left) + 8) }}>
                            {label} · {value().scale.toFixed(2)}×
                          </span>
                        </div>
                        <For each={[22, 50, 78]}>
                          {(x) => (
                            <div
                              class="lo-hog"
                              style={{
                                ...pointStyle(x + (anchor === "near" ? 6 : 0), y()),
                                width: pct(ghost().width * value().scale),
                                height: pct(ghost().height * value().scale),
                                "background-image": `url("${ghost().src}")`,
                                "background-size": "8600% 100%",
                              }}
                            />
                          )}
                        </For>
                      </>
                    );
                  }}
                </For>
              )}
            </Show>
            <Show when={e.visibleOverlays().Triggers}>
              <For each={encounters()}>
                {(item) => {
                  const bad = !e.host.registry().encounters.includes(item.encounter);
                  return (
                    <>
                      <div
                        class={`lo-ov lo-trig${bad ? " lo-bad" : ""}`}
                        style={boxStyle(item.trigger)}
                        data-state={state(item.id)}
                        onPointerDown={(event) => move(event, item.id)}
                      />
                      <div
                        class={`lo-pin${bad ? " lo-bad" : ""}`}
                        aria-selected={e.selection() === item.id ? "true" : "false"}
                        data-state={state(item.id)}
                        title={elementName(item)}
                        style={pointStyle(item.x, item.y)}
                        onPointerDown={(event) => move(event, item.id)}
                      >
                        <span>{bad ? `⚠ ${item.encounter}` : elementName(item)}</span>
                        <i />
                      </div>
                    </>
                  );
                }}
              </For>
            </Show>
            <Show when={boxShown() || selected()?.kind === "obstacle"}>
              <For each={obstacles().filter(({ item }) => item.id === e.selection())}>
                {({ item, rect }) => (
                  <>
                    <For each={obstacleEdges}>
                      {([edge, label]) => {
                        const horizontal = edge === "x1" || edge === "x2";
                        return (
                          <div
                            class={`lo-hdl lo-box-handle ${horizontal ? "lo-x" : "lo-y"}`}
                            style={pointStyle(
                              horizontal ? rect[edge] : (rect.x1 + rect.x2) / 2,
                              horizontal ? (rect.y1 + rect.y2) / 2 : rect[edge],
                            )}
                            title={`${label} obstacle edge`}
                            onPointerDown={(event) =>
                              start(event, item.id, (delta, _keys, bypass) => {
                                const point = horizontal
                                  ? { x: rect[edge] + delta.x, y: (rect.y1 + rect.y2) / 2 }
                                  : { x: (rect.x1 + rect.x2) / 2, y: rect[edge] + delta.y };
                                const value = placement.edge(
                                  horizontal ? "x" : "y",
                                  point,
                                  [item.id],
                                  bypass,
                                );
                                return {
                                  type: "box-edge",
                                  id: item.id,
                                  edge,
                                  initial: rect,
                                  value,
                                };
                              })
                            }
                          />
                        );
                      }}
                    </For>
                    <For each={obstacleCorners}>
                      {([ex, ey, label, resizeCursor]) => (
                        <div
                          class="lo-hdl lo-box-handle"
                          style={{ ...pointStyle(rect[ex], rect[ey]), cursor: resizeCursor }}
                          title={`${label} obstacle corner`}
                          onPointerDown={(event) =>
                            start(event, item.id, (delta, _keys, bypass) => {
                              const snapped = placement.corner(
                                { x: rect[ex] + delta.x, y: rect[ey] + delta.y },
                                [item.id],
                                bypass,
                              );
                              const next: Rect = {
                                ...rect,
                                [ex]:
                                  ex === "x1"
                                    ? Math.min(snapped.x, rect.x2 - 0.1)
                                    : Math.max(snapped.x, rect.x1 + 0.1),
                                [ey]:
                                  ey === "y1"
                                    ? Math.min(snapped.y, rect.y2 - 0.1)
                                    : Math.max(snapped.y, rect.y1 + 0.1),
                              };
                              return { type: "box", id: item.id, rect: next };
                            })
                          }
                        />
                      )}
                    </For>
                  </>
                )}
              </For>
            </Show>
            <For each={players()}>
              {(player) => (
                <>
                  <div
                    class="lo-pbox"
                    data-me={player.me ? "true" : undefined}
                    style={boxStyle(player.rect)}
                    title={`${player.me ? "You" : "Player"} · foot y ${tenth(player.foot.y)}`}
                  />
                  <div
                    class="lo-pfoot"
                    data-me={player.me ? "true" : undefined}
                    style={pointStyle(player.foot.x, player.foot.y)}
                  />
                </>
              )}
            </For>
            <Show when={e.depth() === "colour"}>
              <depth.Lines drag={dragDepth} />
            </Show>
            <Show when={lockedBounds()}>
              {(r) => {
                const origin = () => worldToFrame({ x: 0, y: 0 }, frame());
                return (
                  <div
                    class="lo-locked"
                    style={{
                      left: px(r().left - origin().x),
                      top: px(r().top - origin().y),
                      width: px(r().width),
                      height: px(r().height),
                    }}
                  />
                );
              }}
            </Show>
            <Show when={hoveredBounds()}>
              {(r) => {
                const origin = () => worldToFrame({ x: 0, y: 0 }, frame());
                return (
                  <div
                    class="lo-hov"
                    style={{
                      left: px(r().left - origin().x),
                      top: px(r().top - origin().y),
                      width: px(r().width),
                      height: px(r().height),
                    }}
                  />
                );
              }}
            </Show>
            <Show when={!e.collision() && selectedBounds()}>
              {(r) => {
                const origin = () => worldToFrame({ x: 0, y: 0 }, frame());
                return (
                  <div
                    class="lo-sel"
                    style={{
                      left: px(r().left - origin().x),
                      top: px(r().top - origin().y),
                      width: px(r().width),
                      height: px(r().height),
                      transform:
                        "rotate(" +
                        (oriented()?.angle ?? 0) +
                        "deg) skewX(" +
                        (oriented()?.skew ?? 0) +
                        "deg)",
                    }}
                  >
                    <For each={handles}>
                      {(handle) => {
                        const d = direction(handle),
                          pos = { left: pct(50 + 50 * d.x), top: pct(50 + 50 * d.y) };
                        return (
                          <>
                            <Show when={handle.length === 2}>
                              <i
                                class="turn-handle"
                                data-turn={handle}
                                title="Rotate · Shift snaps to 15°"
                                style={{
                                  ...pos,
                                  transform:
                                    "translate(-50%,-50%) translate(" +
                                    d.x * 12 +
                                    "px," +
                                    d.y * 12 +
                                    "px)",
                                }}
                                onPointerDown={(ev) => transform(ev, handle, true)}
                              />
                            </Show>
                            <i
                              class="size-handle"
                              data-handle={handle}
                              title="Resize · Shift frees axes · Option from centre"
                              style={{ ...pos, cursor: handle + "-resize" }}
                              onPointerDown={(ev) => transform(ev, handle)}
                            />
                          </>
                        );
                      }}
                    </For>
                  </div>
                );
              }}
            </Show>
          </div>
          <Show when={e.depth() === "tilt"}>
            <depth.Tilt frameStyle={frameStyle()} foot={camera.foot()} />
          </Show>
          <Show when={e.depth()}>
            <depth.Ladder />
          </Show>
        </div>
        <Show when={!e.collision() && !dialog() && barAt()}>
          {(at) => (
            <ObjectBar
              editor={e}
              depth={depth}
              at={at()}
              within={
                new DOMRect(clip().left, clip().top, clip().width, clip().height - camera.foot())
              }
            />
          )}
        </Show>
        <ContextMenu
          label="Object"
          at={picker()}
          close={() => {
            setPicker(null);
            e.setHovered(null);
          }}
          entries={entries()}
        />
      </Show>
      <Show when={props.readouts}>
        <div
          class="lo-readouts"
          style={{
            right: px(innerWidth - gameFrame().right + 10),
            top: px(gameFrame().top + 10),
          }}
        >
          <ReadoutsPanel engine={props.engine} />
        </div>
      </Show>
      <Show when={camera.following() && !props.preview}>
        <div
          class="lo-paused lo-following"
          data-below={
            props.paused || e.drawing() ? String(+props.paused + +e.drawing()) : undefined
          }
          style={clientStyle(gameFrame())}
        >
          <Button
            variant="bare"
            class="lo-pill"
            aria-label="Unlock camera"
            onClick={() => camera.setFollowing(false)}
          >
            Camera locked
            <Kbd>{label("Mod+Shift+Enter")}</Kbd>
            {icon(X)}
          </Button>
        </div>
      </Show>
      <Show when={e.drawing() && !props.preview}>
        <div
          class="lo-paused lo-drawing"
          data-below={props.paused ? "" : undefined}
          style={clientStyle(gameFrame())}
        >
          <Button
            variant="bare"
            class="lo-pill"
            aria-label="Stop drawing"
            onClick={() => e.setDrawing(false)}
          >
            Drawing collision boxes
            <Kbd>Esc</Kbd>
            {icon(X)}
          </Button>
        </div>
      </Show>
      <Show when={props.paused}>
        <div class="lo-paused" style={clientStyle(gameFrame())}>
          <Button variant="bare" class="lo-pill" onClick={props.resume}>
            {icon(Play)}
            Resume
          </Button>
        </div>
      </Show>
      <Show when={note()}>
        {(one) => (
          <div
            class="lo-pill lo-note"
            role="status"
            style={{
              left: px(gameFrame().left + gameFrame().width / 2),
              bottom: px(innerHeight - gameFrame().bottom + camera.foot() + 12),
            }}
          >
            {one().text}
            <Show when={one().retry}>
              {(retry) => (
                <Button variant="ghost" size="small" onClick={retry()}>
                  Retry
                </Button>
              )}
            </Show>
          </div>
        )}
      </Show>
    </>
  );
}
