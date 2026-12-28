/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createMemo, createSignal, onCleanup, Show } from "solid-js";
import { Street } from "./street";
import type { LayoutEditor } from "./layout-editor";
import type { BoardScene, EngineHost } from "./host";
import type { CurrentScene, Point } from "../../engine-bridge/layout-types";
import {
  clampZoom,
  fitCamera,
  glideAt,
  logicalAt,
  zoomAt,
  type Camera,
  type Size,
} from "./logic/camera";
import { cameraKey } from "./logic/workspace";

const margin = 24;
const walkKeys = ["KeyW", "KeyA", "KeyS", "KeyD"];
const same = (a: Camera, b: Camera) =>
  Math.abs(a.zoom / b.zoom - 1) < 0.001 && Math.hypot(a.x - b.x, a.y - b.y) * a.zoom < 1;
/** A scene much wider than the window gets an overview to travel along. */
const wide = ({ width, height }: Size) => width / height > 2.2;

/** The board with all scenes. Everything here is in the board's own px, see `EngineHost.scenes`. */
export function createCamera(
  engine: EngineHost,
  e: LayoutEditor,
  root: HTMLElement,
  jump: () => void,
) {
  const game = document.querySelector<HTMLElement>("[data-game-frame]")!;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  // Signals settle later, and a gesture needs the last position at once.
  let now: Camera = { x: 0, y: 0, zoom: 1 };
  const [camera, setCamera] = createSignal(now);
  const [canvas, setCanvas] = createSignal<Size>({ width: 0, height: 0 });
  const [scenes, setScenes] = createSignal<readonly BoardScene[]>([]);
  const [player, setPlayer] = createSignal(engine.player(), {
    equals: (a, b) => a.scene === b.scene && a.x === b.x && a.y === b.y,
  });
  const [panning, setPanning] = createSignal(false);
  /** Whether WASD walks the player. Otherwise it moves the canvas. */
  const [walking, setWalking] = e.setting<boolean>("walk", true);
  /** Whether the camera follows the player as in the game. */
  const [following, writeFollowing] = e.setting<boolean>("follow", false);
  let enabled = false,
    ready = false,
    locked = false,
    space: { since: number; used: boolean } | undefined,
    fast = false,
    timer = 0,
    lastStep = 0,
    glide: { from: Camera; to: Camera; start: number } | undefined,
    drag: AbortController | undefined,
    before: Camera | undefined;
  const held = new Set<string>();
  const events = new AbortController();
  const { signal } = events;

  const place = (scene: CurrentScene): BoardScene =>
    engine.scenes().find((one) => one.scene === scene) ?? {
      scene,
      x: 0,
      y: 0,
      ...e.host.dimensions(),
    };
  const streetHeight = (scene: Size, { width } = canvas()) =>
    wide(scene) ? Math.round(Math.max(40, Math.min(72, width * 0.052))) : 0;
  /** What covers the canvas at the bottom. */
  const foot = () => streetHeight(e.host.dimensions());

  function save() {
    clearTimeout(timer);
    timer = 0;
    if (!ready) return;
    try {
      localStorage.setItem(cameraKey, JSON.stringify(now));
    } catch {}
  }
  function put(next: Camera) {
    now = next;
    setCamera(next);
    clearTimeout(timer);
    timer = window.setTimeout(save, 180);
  }
  function change(next: Camera) {
    glide = undefined;
    put(next);
  }
  function go(next: Camera) {
    if (calm.matches) return change(next);
    glide = { from: now, to: next, start: performance.now() };
  }

  const size = () => ({ width: game.clientWidth, height: game.clientHeight });
  /** Keeps the ends of a scene at the ends of the canvas. */
  function within(scene: BoardScene, x: number, zoom: number) {
    const half = size().width / 2 / zoom;
    if (half * 2 >= scene.width) return scene.x + scene.width / 2;
    const edge = margin / zoom;
    return Math.max(scene.x + half - edge, Math.min(scene.x + scene.width - half + edge, x));
  }
  function middle(scene: BoardScene, zoom: number) {
    return scene.y + scene.height / 2 + streetHeight(scene, size()) / 2 / zoom;
  }
  /** A long scene fills the height, around `x`. Anything else fits as a whole. */
  function overview(scene: BoardScene, x: number, whole = false): Camera {
    const area = { ...size(), height: size().height - streetHeight(scene, size()) };
    const zoom =
      whole || !wide(scene)
        ? fitCamera(scene, area).zoom
        : Math.max(1, area.height - margin) / scene.height;
    return { x: within(scene, x, zoom), y: middle(scene, zoom), zoom };
  }
  function everything(): Camera {
    const all = engine.scenes();
    const x = Math.min(...all.map((one) => one.x)),
      y = Math.min(...all.map((one) => one.y));
    const board = {
      width: Math.max(...all.map((one) => one.x + one.width)) - x,
      height: Math.max(...all.map((one) => one.y + one.height)) - y,
    };
    const fit = fitCamera(board, { ...size(), height: size().height - foot() });
    return { x: x + fit.x, y: y + fit.y + foot() / 2 / fit.zoom, zoom: fit.zoom };
  }
  const playerX = (scene: BoardScene) => {
    const at = engine.player();
    return scene.x + (at.scene === scene.scene ? (at.x * scene.width) / 100 : scene.width / 2);
  };
  const followTarget = (scene: BoardScene, zoom = now.zoom): Camera => ({
    x: within(scene, playerX(scene), zoom),
    y: middle(scene, zoom),
    zoom,
  });
  function setFollowing(on: boolean) {
    writeFollowing(on);
    if (on && enabled && !locked && !drag) {
      release();
      go(followTarget(place(player().scene)));
    } else if (!on) glide = undefined;
  }

  const origin = (c = camera(), { width, height } = canvas()) => ({
    x: width / 2 - c.x * c.zoom,
    y: height / 2 - c.y * c.zoom,
  });
  /** A scene on the canvas, in px from its corner. */
  const rect = (scene: BoardScene) => {
    const { zoom } = camera();
    const at = origin();
    return {
      left: at.x + scene.x * zoom,
      top: at.y + scene.y * zoom,
      width: scene.width * zoom,
      height: scene.height * zoom,
    };
  };

  const painted = new Map<string, { node: HTMLElement; transform: string }>();
  function move(selector: string, x: number, y: number, zoom: number) {
    let last = painted.get(selector);
    if (!last?.node.isConnected) {
      const node = game.querySelector<HTMLElement>(selector);
      if (!node) return;
      last = { node, transform: "" };
      painted.set(selector, last);
    }
    const transform = `translate3d(${x}px,${y}px,0) scale(${zoom})`;
    if (transform === last.transform) return;
    last.transform = transform;
    last.node.style.transform = transform;
    return true;
  }
  function paint() {
    const { zoom } = now;
    const at = origin(now, size());
    const live = place(engine.player().scene);
    const x = at.x + live.x * zoom,
      y = at.y + live.y * zoom;
    move("[data-board]", at.x, at.y, zoom);
    if (move("[data-scrollable-scene]", x, y, zoom)) engine.camera({ x, y, zoom });
  }

  function release() {
    held.clear();
    lastStep = 0;
  }
  function stop() {
    drag?.abort();
    drag = undefined;
    before = undefined;
    space = undefined;
    release();
    if (!signal.aborted) setPanning(false);
  }
  /** One frame of whatever moves the canvas by itself. */
  function step() {
    const time = performance.now();
    if (glide) {
      const { from, to, start } = glide;
      const next = glideAt(from, to, (time - start) / 500);
      if (next === to) glide = undefined;
      put(next);
    }
    if (!held.size) return;
    if (locked || drag) return release();
    const dt = lastStep ? Math.min(0.05, (time - lastStep) / 1000) : 1 / 60;
    lastStep = time;
    const x = +held.has("KeyD") - +held.has("KeyA"),
      y = +held.has("KeyS") - +held.has("KeyW");
    const far = ((fast ? 3600 : 1400) * dt) / (Math.hypot(x, y) || 1);
    if (x || y) pan(x * far, y * far);
  }
  function reset() {
    enabled = false;
    glide = undefined;
    stop();
    save();
    game.removeAttribute("data-camera");
    for (const { node } of painted.values()) node.style.removeProperty("transform");
    painted.clear();
    engine.camera(null);
  }
  function dispose() {
    if (signal.aborted) return;
    events.abort();
    reset();
  }
  onCleanup(dispose);

  let seen: DOMRect | undefined;
  /** Opens with what the game showed, or else where it was left, unless the scene is out of sight there. */
  function start() {
    ready = true;
    const scene = place(engine.host.scene());
    if (seen) {
      const { left, top } = game.getBoundingClientRect();
      const zoom = seen.width / scene.width;
      return change({
        x: scene.x + (size().width / 2 + left - seen.left) / zoom,
        y: scene.y + (size().height / 2 + top - seen.top) / zoom,
        zoom,
      });
    }
    try {
      const saved: Camera = JSON.parse(localStorage.getItem(cameraKey) ?? "null");
      if (
        [saved.x, saved.y, saved.zoom].every(Number.isFinite) &&
        clampZoom(saved.zoom) === saved.zoom
      ) {
        const half = { x: size().width / 2 / saved.zoom, y: size().height / 2 / saved.zoom };
        if (
          saved.x + half.x > scene.x &&
          saved.x - half.x < scene.x + scene.width &&
          saved.y + half.y > scene.y &&
          saved.y - half.y < scene.y + scene.height
        )
          return change(saved);
      }
    } catch {}
    change(overview(scene, playerX(scene)));
  }
  /** Every frame. */
  function sync() {
    const next = engine.player();
    const travelled = next.scene !== player().scene;
    setPlayer(next);
    if (!enabled || !engine.scenes().length) return;
    const lastWidth = canvas().width;
    if (lastWidth !== game.clientWidth || canvas().height !== game.clientHeight) {
      setCanvas(size());
      // A panel that opens covers the right side. What is left of it stays where it is.
      if (ready && lastWidth)
        change({ ...now, x: now.x + (game.clientWidth - lastWidth) / 2 / now.zoom });
    }
    if (!ready) {
      setScenes(engine.scenes());
      game.setAttribute("data-camera", "");
      start();
    }
    if (travelled) {
      engine.activate(next.scene);
      go(followTarget(place(next.scene)));
    } else if (following() && !drag && !locked && !held.size && !glide) {
      const target = followTarget(place(next.scene));
      if (!same(target, now)) put(target);
    }
    step();
    paint();
  }
  function layout(edit: boolean) {
    if (signal.aborted) return;
    if (!edit) return reset();
    enabled = true;
    if (ready) game.setAttribute("data-camera", "");
    sync();
  }

  const offset = (x: number, y: number) => {
    const { left, top, width, height } = game.getBoundingClientRect();
    return { x: x - left - width / 2, y: y - top - height / 2 };
  };
  function pan(dx: number, dy: number) {
    change({ ...now, ...logicalAt(now, { x: dx, y: dy }) });
  }
  function zoom(value: number, point: Point = { x: 0, y: 0 }) {
    if (locked || drag || (now.zoom < 0.1 && value < now.zoom)) return;
    change(zoomAt(now, point, value));
  }
  /** The selection, or in turns: the height of the scene, the whole scene, the whole board. */
  function fit(selection = false) {
    if (locked || drag) return;
    const item = e.selected();
    if (!selection) {
      const scene = place(e.scene());
      const views = [overview(scene, now.x), overview(scene, now.x, true), everything()];
      const at = views.findIndex((view) => same(view, now));
      const next = views.slice(at + 1).find((view) => !same(view, now)) ?? views[0]!;
      return change(next);
    }
    const bounds = item && (e.layers.bounds() ?? engine.bounds(item.id));
    if (!bounds) return;
    const area = size();
    change({
      ...logicalAt(now, offset(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)),
      zoom:
        bounds.width && bounds.height
          ? clampZoom(
              now.zoom *
                Math.min((area.width - 96) / bounds.width, (area.height - 96) / bounds.height),
            )
          : 1,
    });
  }
  /** Brings something on screen, if it isn't already. */
  function reveal(ids: readonly string[], key: CurrentScene = e.scene()) {
    if (!enabled || locked || drag) return;
    const scene = place(key);
    const item = e.elements().find((one) => ids.includes(one.id));
    const picture = item?.kind === "asset" ? (item.upload ?? e.layers.image(item)) : undefined;
    const half =
      item?.kind === "asset"
        ? ((item.width ?? picture?.width ?? 0) * item.scale) / 2
        : item?.kind === "obstacle"
          ? (item.width * scene.width) / 200
          : 0;
    const at = item
      ? {
          x: scene.x + (item.x * scene.width) / 100 + half,
          y: scene.y + (item.y * scene.height) / 100,
        }
      : { x: within(scene, now.x, now.zoom), y: middle(scene, now.zoom) };
    const area = size();
    const reach = {
      x: area.width / 2 / now.zoom - Math.min(half, 200) - 20,
      y: area.height / 2 / now.zoom,
    };
    const outside = {
      x: Math.abs(at.x - now.x) > reach.x,
      y: Math.abs(at.y - now.y) > reach.y,
    };
    if (outside.x || outside.y)
      change({
        ...now,
        x: outside.x ? within(scene, at.x, now.zoom) : now.x,
        y: outside.y ? middle(scene, now.zoom) : now.y,
      });
  }
  function seek() {
    const scene = place(player().scene);
    go({ ...now, x: playerX(scene), y: scene.y + (player().y * scene.height) / 100 });
  }
  /** Where the player is when they are out of sight: a point at the edge and the way there. */
  const pointer = createMemo(() => {
    const at = player();
    const scene = scenes().find((one) => one.scene === at.scene);
    const { width, height } = canvas();
    if (!scene || !width) return null;
    const box = rect(scene);
    const x = box.left + (at.x * box.width) / 100,
      y = box.top + (at.y * box.height) / 100;
    const bottom = height - foot();
    if (x >= 0 && x <= width && y >= 0 && y <= bottom) return null;
    const left = Math.round(Math.max(margin, Math.min(width - margin, x))),
      top = Math.round(Math.max(margin, Math.min(bottom - margin, y)));
    return { left, top, angle: Math.round((Math.atan2(y - top, x - left) * 180) / Math.PI) };
  });

  /** The part of the scene on screen, in percent of its width. */
  const shown = () => {
    const scene = place(e.scene());
    const half = canvas().width / 2 / camera().zoom;
    const at = (x: number) => Math.max(0, Math.min(100, ((x - scene.x) * 100) / scene.width));
    return { from: at(camera().x - half), to: at(camera().x + half) };
  };
  /** Moves along the street. From far away it goes back to a size you can work in. */
  function along(percent: number) {
    if (locked || drag) return;
    const scene = place(e.scene());
    const { from, to } = shown();
    const x = scene.x + (percent * scene.width) / 100;
    if (to - from > 90) return change(overview(scene, x));
    const reach = size().height / 2 / now.zoom;
    const inside = now.y + reach > scene.y && now.y - reach < scene.y + scene.height;
    change({
      ...now,
      x: within(scene, x, now.zoom),
      y: inside ? now.y : middle(scene, now.zoom),
    });
  }

  function keydown(event: KeyboardEvent) {
    if (!enabled) return false;
    const mod = event.metaKey || event.ctrlKey;
    if (mod && event.shiftKey && !event.altKey && event.key === "Enter") {
      if (!event.repeat) setFollowing(!following());
      return true;
    }
    if (event.code === "Space") {
      if (!locked && !event.repeat) {
        space = { since: performance.now(), used: false };
        setPanning(true);
      }
    } else if (!mod && !event.altKey && walkKeys.includes(event.code)) {
      if (walking() || locked || drag) return false;
      glide = undefined;
      fast = event.shiftKey;
      held.add(event.code);
    } else if (event.shiftKey && event.code === "Digit1") fit();
    else if (event.shiftKey && event.code === "Digit2") fit(true);
    else if (event.code === "KeyF" && !mod && !event.altKey) fit(!!e.selected());
    else if (mod && event.code === "Digit0") zoom(1);
    else if (["+", "=", "-"].includes(event.key)) zoom(now.zoom * (event.key === "-" ? 0.8 : 1.25));
    else return false;
    return true;
  }
  const shift = (event: KeyboardEvent) => void (fast = event.shiftKey);
  window.addEventListener("keydown", shift, { capture: true, signal });
  window.addEventListener(
    "keyup",
    (event) => {
      shift(event);
      if (event.code === "Space" && space) {
        // A tap is still the player's jump.
        if (!space.used && performance.now() - space.since < 250) jump();
        space = undefined;
        if (!drag) setPanning(false);
      }
      held.delete(event.code);
      if (!held.size) lastStep = 0;
    },
    { capture: true, signal },
  );
  window.addEventListener("pagehide", save, { signal });
  window.addEventListener("blur", stop, { signal });
  document.addEventListener("visibilitychange", stop, { signal });

  const inside = (event: Event) => (event.target as Element).closest(".lo-canvas");
  root.addEventListener(
    "wheel",
    (ev) => {
      if (!enabled || !inside(ev)) return;
      ev.preventDefault();
      if (locked || drag) return;
      // WheelEvent has no device type. Trackpads typically report fine or two-axis deltas.
      const legacy = (ev as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
      const wheel =
        ev.deltaMode !== 0 ||
        (!ev.deltaX &&
          Math.abs(ev.deltaY) >= 48 &&
          (legacy ? Math.abs(legacy) % 120 === 0 : Number.isInteger(ev.deltaY)));
      if (ev.ctrlKey || ev.metaKey || wheel) {
        const dy = ev.deltaMode ? ev.deltaY * 16 : ev.deltaY;
        zoom(
          now.zoom * Math.exp(-dy * (ev.ctrlKey ? 0.01 : 0.002)),
          offset(ev.clientX, ev.clientY),
        );
      } else pan(ev.deltaX, ev.deltaY);
    },
    { capture: true, passive: false, signal },
  );
  root.addEventListener(
    "pointerdown",
    (ev) => {
      if (!enabled || !inside(ev) || locked || drag) return;
      if (ev.button !== 1 && !(space && ev.button === 0)) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (space) space.used = true;
      setPanning(true);
      const from = now;
      before = now;
      const controller = new AbortController();
      drag = controller;
      const options = { signal: controller.signal };
      const move = (p: PointerEvent) => {
        if (p.pointerId !== ev.pointerId) return;
        const by = { x: ev.clientX - p.clientX, y: ev.clientY - p.clientY };
        change({ ...from, ...logicalAt(from, by) });
      };
      window.addEventListener("pointermove", move, options);
      window.addEventListener(
        "pointerup",
        (p) => {
          if (p.pointerId !== ev.pointerId) return;
          move(p);
          controller.abort();
          drag = undefined;
          before = undefined;
          setPanning(!!space);
        },
        options,
      );
      window.addEventListener("pointercancel", stop, options);
    },
    { capture: true, signal },
  );
  e.view.reveal = reveal;

  return {
    busy: () => locked || !!drag,
    cancel() {
      if (!before) return false;
      change(before);
      stop();
      return true;
    },
    resetWorkspace() {
      stop();
      const scene = place(e.scene());
      change(overview(scene, playerX(scene)));
    },
    /** The whole scene in one strip, at the bottom of the canvas. */
    Strip: () => (
      <Show when={foot()}>
        <Street
          editor={e}
          size={{ width: canvas().width, height: foot() }}
          shown={shown()}
          player={player().scene === e.scene() ? player() : null}
          travel={along}
        />
      </Show>
    ),
    walking,
    setWalking(on: boolean) {
      release();
      setWalking(on);
    },
    following,
    setFollowing,
    /** The scene the player is in. */
    home: () => player().scene,
    scenes,
    rect,
    pointer,
    seek,
    foot,
    fit,
    reveal: (id: string) => reveal([id]),
    far: () => camera().zoom < 0.2,
    dispose,
    /** Before the first `layout`: where the player's scene is in the window. */
    open: (at: DOMRect) => void (seen = at),
    layout,
    sync,
    keydown,
    pan,
    panning,
    lock: (value: boolean) => void (locked = value),
  };
}
export type EditorCamera = ReturnType<typeof createCamera>;
