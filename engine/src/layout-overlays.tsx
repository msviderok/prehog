/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createPlacement } from "./placement";
import { Button } from "./components/ui/Button";
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import type { FloorEdges, Point, Rect } from "../../engine-bridge/layout-types";
import type { EditorCamera } from "./camera";
import { label as keyLabel } from "./logic/shortcuts";
import { edgeVelocity } from "./logic/camera";
import type { EngineHost } from "./host";
import type { LayoutEditor } from "./layout-editor";
import { elementName, emptyAssets } from "./layout-outline";
import { copies } from "./logic/clipboard";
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
import { applyEdit, frameToWorldDelta, worldToFrame, type LayoutEdit } from "./logic/layout-edit";
import { scope } from "./logic/revision-diff";
import { changeSummary } from "../../engine-bridge/revision";
import { RevisionOverlay } from "./revision-overlay";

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

export function Overlays(props: {
  camera: EditorCamera;
  engine: EngineHost;
  editor: LayoutEditor;
  playing: boolean;
  held: string;
  help: () => void;
}) {
  const e = props.editor;
  const camera = props.camera;
  const [frame, setFrame] = createSignal(new DOMRect());
  const [clip, setClip] = createSignal(new DOMRect());
  const [selectedBounds, setSelectedBounds] = createSignal<DOMRect | null>(null);
  const [hoveredBounds, setHoveredBounds] = createSignal<DOMRect | null>(null);
  const [players, setPlayers] = createSignal<ReturnType<EngineHost["players"]>>([]);
  const [playBounds, setPlayBounds] = createSignal(new DOMRect());
  const layers = e.layers;
  const [cloneIds, setCloneIds] = createSignal<string[]>([]);
  const oriented = createMemo(() =>
    layers.boxes().length === 1 ? transformFrame(layers.boxes(), e.host.dimensions()) : null,
  );
  const placement = createPlacement(e, camera, frame, clip, () => props.playing);
  const [marquee, setMarquee] = createSignal<DOMRect | null>(null);
  const [picker, setPicker] = createSignal<{ x: number; y: number; ids: string[] } | null>(null);
  const style = document.createElement("style");
  document.head.append(style);
  const selector = (id: string) => '[data-scene] [data-layout-id="' + CSS.escape(id) + '"]';
  createEffect(
    () => ({
      hidden: layers.flags().hidden.slice(),
      hover: e.hovered(),
      replace: placement.replacing(),
      play: props.playing,
      peek: e.peek(),
    }),
    ({ hidden, hover, play, peek, replace }) => {
      style.textContent =
        play || peek
          ? ""
          : hidden.map((id) => selector(id) + "{visibility:hidden!important}").join("") +
            (replace ? selector(replace) + "{opacity:0!important}" : "") +
            (hover && layers.eligible(hover)
              ? selector(hover) + "::before{opacity:1!important}"
              : "");
    },
  );
  onCleanup(() => style.remove());
  function hits(event: MouseEvent) {
    return e.host.elementsAt(event.clientX, event.clientY).filter(layers.eligible);
  }
  function menu(event: MouseEvent) {
    event.preventDefault();
    const ids = hits(event);
    setPicker(
      ids.length
        ? {
            x: Math.min(event.clientX, innerWidth - 212),
            y: Math.min(event.clientY, innerHeight - 220),
            ids,
          }
        : null,
    );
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
  let animation: number;
  let disposed = false;
  function update() {
    if (disposed) return;
    const playersNow = props.playing ? [] : props.engine.players();
    camera.sync(playersNow);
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
    const nextPlayers = e.visibleOverlays().Floor ? playersNow : [];
    const gameFrame =
      document.querySelector("[data-game-frame]")?.getBoundingClientRect() ?? nextClip;
    setFrame((previous) => (sameRect(previous, nextFrame) ? previous : nextFrame));
    setClip((previous) => (sameRect(previous, nextClip) ? previous : nextClip));
    setSelectedBounds((previous) => (sameRect(previous, bounds) ? previous : bounds));
    setHoveredBounds((previous) => (sameRect(previous, hoverBounds) ? previous : hoverBounds));
    setPlayers((previous) => (samePlayers(previous, nextPlayers) ? previous : nextPlayers));
    setPlayBounds((previous) => (sameRect(previous, gameFrame) ? previous : gameFrame));
    animation = requestAnimationFrame(update);
  }
  queueMicrotask(update);
  onCleanup(() => {
    disposed = true;
    e.interaction.cancel = () => false;
    finishDrag?.();
    cancelAnimationFrame(animation);
  });

  function start(
    event: PointerEvent,
    id: string | null,
    change?: (delta: Point, keys: Modifiers, bypass: boolean) => LayoutEdit,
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
    if (!base || session.busy) return;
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
      e.setAction("");
      if (id && commit && session.snapshot === base && e.scene() === scene && !props.playing) {
        if (moved) {
          session.commit(preview);
          if (duplicate) {
            layers.chooseAdded(ids);
            e.clipboard.remember(copies(group, offset, ids), offset);
          }
        } else if (group.length > 1) e.select(id);
      }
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
        } else if (!commit && scene === e.scene() && !props.playing) layers.choose(original);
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
      if (e.scene() !== scene || (id && e.selection() !== before) || props.playing) return finish();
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
        e.setAction("Duplicate");
      } else {
        if (!change) e.setAction("Move");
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
      const r = clip(),
        g = camera.gutter();
      const x = edgeVelocity(pointer.clientX - r.left - g, r.width - g) * dt;
      const y = edgeVelocity(pointer.clientY - r.top - g, r.height - g - 32) * dt;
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
      if (turn) {
        const result = rotation(boxes, size, origin, delta, keys.shift);
        e.setAction(
          "Rotate · " + Number(result.angle.toFixed(1)) + "°" + (keys.shift ? " · 15° steps" : ""),
        );
        return result.edit;
      }
      const mode = keys.shift
        ? "Freeform"
        : boxes.length === 1 && boxes[0]!.asset.sizing === "stretch"
          ? "Stretch"
          : "Proportional";
      e.setAction(mode + (keys.alt ? " · From centre" : ""));
      return resize(boxes, size, handle, delta, keys);
    });
  }
  function collisionMove(event: PointerEvent, id: string, rect: Rect) {
    start(event, id, (delta, _keys, bypass) => {
      const { x, y } = placement.boxMove(rect, delta, [id], bypass);
      return {
        type: "asset",
        id,
        fields: {
          obstacle: {
            ...e.selectedObstacle(),
            box: "drawn",
            rect: { x1: rect.x1 + x, x2: rect.x2 + x, y1: rect.y1 + y, y2: rect.y2 + y },
          },
        },
      };
    });
  }
  function move(event: PointerEvent, id: string) {
    if (event.button !== 0 || !layers.eligible(id)) return;
    if (event.metaKey || event.ctrlKey) return background(event);
    if (event.shiftKey) {
      layers.pick(id, true);
      return;
    }
    const asset = layers.assets().some((a) => a.id === id);
    start(event, id, asset ? undefined : (delta) => ({ type: "move", id, delta }));
  }
  function background(event: PointerEvent) {
    if (event.button !== 0) return;
    setPicker(null);
    const ids = hits(event);
    if (!ids.length) return start(event, null);
    if (event.metaKey || event.ctrlKey) {
      const next = (ids.indexOf(e.selection() ?? "") + 1) % ids.length;
      layers.pick(ids[next]!, event.shiftKey);
    } else move(event, ids[0]!);
  }

  const floor = () => e.layout()?.floor;
  const spawn = () => e.layout()?.spawn;
  const selected = () => e.selected();
  const obstacles = createMemo(() => {
    if (!e.visibleOverlays().Obstacles) return [];
    return e.elements().flatMap((item) => {
      if (item.kind !== "asset" || !layers.eligible(item.id)) return [];
      if (e.collision() && item.id === e.selection())
        return [{ item, rect: e.collisionRect(item) }];
      if (item.disabled || !item.obstacle) return [];
      const rect = item.obstacle.box === "drawn" ? item.obstacle.rect : e.spriteRect(item);
      return rect ? [{ item, rect }] : [];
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
  const emptyStyle = () => ({
    left: px(Math.max(0, clip().left - frame().left)),
    right: px(Math.max(0, frame().right - clip().right)),
  });
  const playStyle = () => {
    const r = playBounds();
    return { left: px(r.left + r.width / 2), top: px(r.top + 8) };
  };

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

  const [cursor, setCursor] = createSignal<Point>();
  const coordinates = (p: Point) => "X " + tenth(p.x) + "  Y " + tenth(p.y);
  const status = createMemo(() => {
    const h = placement.hint(),
      rect = marquee(),
      action = e.action(),
      point = cursor();
    const size = e.host.dimensions(),
      selection = enclosing(layers.boxes());
    const dimensions = (w: number, height: number) => tenth(w) + " × " + tenth(height) + " px";
    const xy = point ? coordinates(point) : "";
    if (camera.panning()) return ["Pan", xy, "Release to stop"];
    if (e.peek()) return ["Compare r" + e.peek()!.revision, xy, "Esc to exit"];
    if (placement.message()) return [placement.message()];
    if (h) {
      const guides = h.guides
        .map((g) => g.axis.toUpperCase() + " " + g.kind + " " + tenth(g.distance) + " px")
        .join(" · ");
      const hint =
        h.mode.startsWith("Move") || h.mode.startsWith("Resize")
          ? keyLabel("Mod") + " bypass snap"
          : keyLabel("Alt") + " stamp · " + keyLabel("Shift") + " replace";
      return [
        action === "Duplicate" ? h.mode.replace("Move", action) : h.mode,
        coordinates(h.point),
        [guides, hint].filter(Boolean).join(" · "),
      ];
    }
    if (rect)
      return [
        "Marquee",
        dimensions(
          (rect.width * size.width) / frame().width,
          (rect.height * size.height) / frame().height,
        ),
        "Esc cancel",
      ];
    const info = selection
      ? dimensions((selection.width * size.width) / 100, (selection.height * size.height) / 100)
      : xy;
    if (action.startsWith("Rotate")) return [action, info, keyLabel("Shift") + " 15° steps"];
    if (action) return [action, info, keyLabel("Shift") + " free · " + keyLabel("Alt") + " centre"];
    if (e.collision()) {
      const item = e.selected();
      const box = item?.kind === "asset" && e.collisionRect(item);
      return [
        "Collision",
        box
          ? dimensions(
              ((box.x2 - box.x1) * size.width) / 100,
              ((box.y2 - box.y1) * size.height) / 100,
            )
          : xy,
        e.gesture() ? "Esc cancel" : "H or Esc to exit",
      ];
    }
    if (e.gesture()) return ["Adjust", xy || info, "Esc cancel"];
    if (e.selection())
      return [
        layers.ids().length > 1 ? layers.ids().length + " selected" : "Selected",
        info,
        keyLabel("Shift+2") + " fit selection",
      ];
    return ["Select", xy, "Space + drag to pan · Tab focus"];
  });

  return (
    <Show
      when={!props.playing}
      fallback={
        <div class="cmp" style={playStyle()}>
          Playing the draft · Esc to edit
        </div>
      }
    >
      <Show when={e.peek()}>
        {(shown) => (
          <div
            class="cmp lo-peek"
            role="status"
            style={{ ...playStyle(), "max-width": px(Math.max(0, clip().width - 64)) }}
          >
            <span class="rev-old">
              {scope(shown().key)} r{shown().revision}
            </span>
            <span class="rev-new">Draft</span>
            {shown().snapshot === null
              ? "Revision unavailable"
              : shown().snapshot && e.session(shown().key).snapshot
                ? changeSummary(shown().snapshot!, e.session(shown().key).snapshot!)
                : "Loading…"}
            <small>{shown().pinned ? "Pinned · Esc to exit" : "Click to pin"}</small>
          </div>
        )}
      </Show>
      <div
        class="lo-canvas"
        data-collision={String(!e.peek() && e.collision())}
        onContextMenu={(event) => {
          if (!e.peek()) menu(event);
        }}
        onPointerMove={(event) => {
          const f = frame();
          setCursor({
            x: (100 * (event.clientX - f.x)) / f.width,
            y: (100 * (event.clientY - f.y)) / f.height,
          });
          e.trackPointer({ x: event.clientX, y: event.clientY });
          if (!drag && !picker()) e.setHovered(hits(event)[0] ?? null);
        }}
        onPointerLeave={() => {
          setCursor(undefined);
          e.trackPointer(undefined);
          e.setHovered(null);
        }}
        data-pan={camera.panning() ? "true" : undefined}
        style={clientStyle(clip())}
        data-peek={e.peek() ? "true" : undefined}
      >
        <div
          class="lo-shield"
          onPointerDown={(event) => {
            if (!e.peek()) background(event);
          }}
        />
        <camera.Chrome help={props.help}>
          <div class="cam-info" title={status().join(" · ")}>
            <strong>{status()[0]}</strong>
            <span>{status()[1]}</span>
            <small>{status()[2]}</small>
          </div>
          <Show when={props.held}>
            <kbd class="cam-keys">{props.held}</kbd>
          </Show>
        </camera.Chrome>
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
          <RevisionOverlay editor={e} inset={Math.max(0, clip().left - frame().left) + 28} />
          <placement.Art />
          <For each={obstacles()}>
            {({ item, rect }) => (
              <div
                class={`lo-ov lo-box${item.obstacle?.box === "drawn" ? " lo-drawn" : ""}`}
                style={boxStyle(rect)}
                data-state={state(item.id)}
                onPointerDown={(event) =>
                  e.collision() && item.id === e.selection()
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
                      <div class={`lo-pline lo-${anchor}`} style={{ top: pct(y()) }}>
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
          <Show when={e.collision() && selected()?.kind === "asset"}>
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
                                "Resize obstacle",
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
                              "Resize obstacle",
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
                            return {
                              type: "asset",
                              id: item.id,
                              fields: {
                                obstacle: {
                                  ...e.selectedObstacle(),
                                  box: "drawn",
                                  rect: next,
                                },
                              },
                            };
                          })
                        }
                      />
                    )}
                  </For>
                </>
              )}
            </For>
          </Show>
          <Show when={e.layout() && !e.elements().some((item) => item.kind === "asset")}>
            <div class="lo-canvas-empty" style={emptyStyle()}>
              <span>{emptyAssets}</span>
            </div>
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
                  <span>
                    {Math.round((r().width * e.host.dimensions().width) / frame().width)} ×{" "}
                    {Math.round((r().height * e.host.dimensions().height) / frame().height)} px
                  </span>
                </div>
              );
            }}
          </Show>
        </div>
      </div>
      <Show when={picker()}>
        {(p) => (
          <div
            class="lo-dismiss"
            onPointerDown={() => setPicker(null)}
            onContextMenu={(ev) => {
              ev.preventDefault();
              setPicker(null);
            }}
          >
            <div
              class="menu lo-picker"
              style={{ left: px(p().x), top: px(p().y) }}
              onPointerDown={(ev) => ev.stopPropagation()}
            >
              <strong>Select layer</strong>
              <For
                each={e
                  .elements()
                  .filter((a) => p().ids.includes(a.id))
                  .sort((a, b) => p().ids.indexOf(a.id) - p().ids.indexOf(b.id))}
              >
                {(a) => (
                  <Button
                    class="lo-plain"
                    type="button"
                    onClick={(ev) => {
                      layers.pick(a.id, ev.shiftKey);
                      setPicker(null);
                    }}
                  >
                    {elementName(a)}
                  </Button>
                )}
              </For>
            </div>
          </div>
        )}
      </Show>
    </Show>
  );
}
