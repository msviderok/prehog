/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { type ParentProps, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { Button } from "./components/ui/Button";
import { Select } from "./components/ui/Controls";
import type { LayoutEditor } from "./layout-editor";
import type { EngineHost } from "./host";
import {
  fitCamera,
  logicalAt,
  zoomAt,
  ticks,
  clampZoom,
  type Camera,
  type Size,
} from "./logic/camera";

import { cameraKey } from "./logic/workspace";
type Guide = { axis: "x" | "y"; value: number };
type State = { camera: Camera; guides: Guide[] };
const px = (n: number) => n + "px";
export function createCamera(engine: EngineHost, e: LayoutEditor, root: HTMLElement) {
  const game = document.querySelector<HTMLElement>("[data-game-frame]")!;
  const [rulers, setRulers] = e.setting<boolean>("rulers", true);
  const [outline, setOutline] = e.setting<boolean>("viewport", true);
  const [camera, setCamera] = createSignal<Camera>({ x: 0, y: 0, zoom: 1 });
  const [guides, setGuides] = createSignal<Guide[]>([]);
  const [area, setArea] = createSignal({ width: 0, height: 0 });
  const [device, setDevice] = createSignal<Size>({ width: 0, height: 0 });
  const [player, setPlayer] = createSignal(50);
  const [panning, setPanning] = createSignal(false);
  const gutter = () => (rulers() ? 20 : 0);
  let key = "",
    enabled = false,
    space = false,
    locked = false,
    shift = false,
    timer = 0,
    lastPanTime = 0,
    panDirty = false;
  const heldPan = new Set<string>();
  let drag: AbortController | undefined;
  let before: State | undefined;
  const events = new AbortController();
  const signal = events.signal;
  function save() {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    if (key)
      try {
        localStorage.setItem(key, JSON.stringify({ camera: camera(), guides: guides() }));
      } catch {}
  }
  function restore(next: string, size: Size) {
    save();
    key = next;
    let saved: State | undefined;
    try {
      saved = JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {}
    const c = saved?.camera;
    setCamera(
      c && [c.x, c.y, c.zoom].every(Number.isFinite) && c.zoom > 0 && c.zoom <= 16
        ? c
        : fitCamera(e.host.dimensions(), size),
    );
    setGuides(
      Array.isArray(saved?.guides)
        ? saved.guides.filter((g) => g && ["x", "y"].includes(g.axis) && Number.isFinite(g.value))
        : [],
    );
  }
  const origin = (c = camera()) => ({
    x: gutter() + area().width / 2 - c.x * c.zoom,
    y: gutter() + area().height / 2 - c.y * c.zoom,
  });
  let lastTransform = "";
  let sceneLayer: HTMLElement | null = null;
  function getSceneLayer() {
    if (!sceneLayer?.isConnected) sceneLayer = game.querySelector("[data-scrollable-scene]");
    return sceneLayer;
  }
  function paint(c = camera()) {
    const p = origin(c);
    const transform = `translate3d(${p.x}px,${p.y}px,0) scale(${c.zoom})`;
    const layer = getSceneLayer();
    if (layer && transform !== lastTransform) {
      layer.style.transform = transform;
      lastTransform = transform;
    }
  }
  function scheduleSave() {
    clearTimeout(timer);
    timer = window.setTimeout(save, 180);
  }
  function change(next: Camera) {
    setCamera(next);
    scheduleSave();
  }
  window.addEventListener("pagehide", save, { signal });
  function stopPan() {
    heldPan.clear();
    shift = false;
    lastPanTime = 0;
    if (panDirty) {
      panDirty = false;
      scheduleSave();
    }
  }
  function stepPan() {
    if (!heldPan.size) {
      lastPanTime = 0;
      return;
    }
    if (locked || drag) {
      stopPan();
      return;
    }
    const now = performance.now();
    const dt = lastPanTime ? Math.min(0.05, (now - lastPanTime) / 1000) : 1 / 60;
    lastPanTime = now;
    const dirX = (heldPan.has("KeyD") ? 1 : 0) - (heldPan.has("KeyA") ? 1 : 0);
    const dirY = (heldPan.has("KeyS") ? 1 : 0) - (heldPan.has("KeyW") ? 1 : 0);
    if (!dirX && !dirY) return;
    const len = Math.hypot(dirX, dirY);
    const speed = shift ? 3600 : 1400;
    const next = logicalPan(camera(), (dirX / len) * speed * dt, (dirY / len) * speed * dt);
    setCamera(next);
    panDirty = true;
    return next;
  }
  function stop() {
    drag?.abort();
    drag = undefined;
    before = undefined;
    space = false;
    stopPan();
    if (!signal.aborted) setPanning(false);
  }
  function reset() {
    enabled = false;
    stop();
    save();
    game.removeAttribute("data-camera");
    sceneLayer?.style.removeProperty("transform");
    sceneLayer = null;
    game.style.removeProperty("--editor-player-x");
    lastTransform = "";
  }
  function dispose() {
    if (signal.aborted) return;
    events.abort();
    reset();
  }
  onCleanup(dispose);
  function sync(players: ReturnType<EngineHost["players"]>) {
    if (!enabled) return;
    const width = Math.max(1, game.clientWidth - gutter()),
      height = Math.max(1, game.clientHeight - gutter() - 32);
    if (area().width !== width || area().height !== height) setArea({ width, height });
    const next = cameraKey(e.scene());
    if (next !== key) restore(next, { width, height });
    const current = stepPan();
    const x = players.find((p) => p.me)?.foot.x ?? 50;
    const playerX = px((x * e.host.dimensions().width) / 100);
    if (game.style.getPropertyValue("--editor-player-x") !== playerX)
      game.style.setProperty("--editor-player-x", playerX);
    if (x !== player()) setPlayer(x);
    paint(current);
  }
  function layout(edit: boolean, frame: Size) {
    if (signal.aborted) return;
    if (!edit) return reset();
    enabled = true;
    setDevice(frame);
    game.setAttribute("data-camera", "");
    sync(engine.players());
  }
  function offset(x: number, y: number) {
    const rect = game.getBoundingClientRect();
    return {
      x: x - rect.x - gutter() - area().width / 2,
      y: y - rect.y - gutter() - area().height / 2,
    };
  }
  function logicalPan(c: Camera, dx: number, dy: number) {
    return { ...c, ...logicalAt(c, { x: dx, y: dy }) };
  }
  function pan(dx: number, dy: number) {
    setCamera((c) => logicalPan(c, dx, dy));
    scheduleSave();
  }
  function zoom(value: number, point = { x: 0, y: 0 }) {
    if (locked || drag || (camera().zoom < 0.1 && value < camera().zoom)) return;
    change(zoomAt(camera(), point, value));
  }
  function fit(selection = false) {
    if (locked || drag) return;
    const item = e.selected();
    if (!selection) return change(fitCamera(e.host.dimensions(), area()));
    if (!item) return;
    const bounds = e.layers.bounds() ?? engine.bounds(item.id);
    if (bounds?.width && bounds.height) {
      const p = logicalAt(
        camera(),
        offset(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2),
      );
      change({
        ...p,
        zoom: clampZoom(
          camera().zoom *
            Math.min((area().width - 72) / bounds.width, (area().height - 72) / bounds.height),
        ),
      });
    } else {
      const size = e.host.dimensions();
      change({ x: (item.x * size.width) / 100, y: (item.y * size.height) / 100, zoom: 1 });
    }
  }
  function keydown(event: KeyboardEvent) {
    if (!enabled) return false;
    if (event.code === "Space") {
      if (!locked) {
        space = true;
        setPanning(true);
      }
    } else if (
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      ["KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)
    ) {
      if (locked || drag) return false;
      shift = event.shiftKey;
      if (!heldPan.has(event.code)) {
        if (!heldPan.size) lastPanTime = performance.now();
        heldPan.add(event.code);
      }
    } else if (event.shiftKey && event.code === "Digit1") fit();
    else if (event.shiftKey && event.code === "Digit2") fit(true);
    else if ((event.metaKey || event.ctrlKey) && event.code === "Digit0") zoom(1);
    else if (["+", "=", "-"].includes(event.key))
      zoom(camera().zoom * (event.key === "-" ? 0.8 : 1.25));
    else return false;
    return true;
  }
  window.addEventListener(
    "keydown",
    (ev) => {
      shift = ev.shiftKey;
    },
    { capture: true, signal },
  );
  window.addEventListener(
    "keyup",
    (ev) => {
      shift = ev.shiftKey;
      if (ev.code === "Space") {
        space = false;
        if (!drag) setPanning(false);
      } else if (["KeyW", "KeyA", "KeyS", "KeyD"].includes(ev.code)) {
        heldPan.delete(ev.code);
        if (!heldPan.size) {
          lastPanTime = 0;
          if (panDirty) {
            panDirty = false;
            scheduleSave();
          }
        }
      }
    },
    { capture: true, signal },
  );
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
          camera().zoom * Math.exp(-dy * (ev.ctrlKey ? 0.01 : 0.002)),
          offset(ev.clientX, ev.clientY),
        );
      } else pan(ev.deltaX, ev.deltaY);
    },
    { capture: true, passive: false, signal },
  );
  function track(ev: PointerEvent, move: (pointer: PointerEvent) => void, end: () => void) {
    ev.preventDefault();
    ev.stopPropagation();
    const controller = new AbortController();
    before = { camera: camera(), guides: guides() };
    drag = controller;
    const opts = { signal: controller.signal };
    window.addEventListener(
      "pointermove",
      (p) => {
        if (p.pointerId === ev.pointerId) move(p);
      },
      opts,
    );
    window.addEventListener(
      "pointerup",
      (p) => {
        if (p.pointerId !== ev.pointerId) return;
        move(p);
        controller.abort();
        drag = undefined;
        before = undefined;
        setPanning(space);
        end();
      },
      opts,
    );
    window.addEventListener("pointercancel", stop, opts);
  }
  root.addEventListener(
    "pointerdown",
    (ev) => {
      if (
        !enabled ||
        !inside(ev) ||
        locked ||
        drag ||
        !(ev.button === 1 || (space && ev.button === 0))
      )
        return;
      setPanning(true);
      const start = camera();
      track(
        ev,
        (p) => {
          change(logicalPan(start, ev.clientX - p.clientX, ev.clientY - p.clientY));
        },
        () => {},
      );
    },
    { capture: true, signal },
  );
  function guide(ev: PointerEvent, axis: Guide["axis"], index = guides().length) {
    if (locked || drag || ev.button !== 0) return;
    const originalGuides = guides();
    let moved = false;
    track(
      ev,
      (p) => {
        if (!moved && Math.hypot(p.clientX - ev.clientX, p.clientY - ev.clientY) < 3) return;
        moved = true;
        const v = logicalAt(camera(), offset(p.clientX, p.clientY))[axis];
        const next = originalGuides.slice();
        const rect = game.getBoundingClientRect();
        if ((axis === "x" ? p.clientX - rect.left : p.clientY - rect.top) < gutter())
          next.splice(index, 1);
        else next[index] = { axis, value: Math.round(v) };
        setGuides(next);
      },
      scheduleSave,
    );
  }
  function editGuide(i: number) {
    const g = guides()[i]!;
    const input = window.prompt("Guide position in logical pixels", String(g.value));
    if (!input?.trim() || !Number.isFinite(Number(input))) return;
    setGuides((all) => all.map((v, j) => (j === i ? { ...g, value: Number(input) } : v)));
    scheduleSave();
  }
  const viewport = () => {
    const d = e.host.dimensions(),
      scale = Math.min(device().height / d.height, 1);
    const width = Math.min(d.width, device().width / scale);
    const x = Math.max(0, Math.min(d.width - width, (d.width * player()) / 100 - width / 2));
    return {
      left: px(origin().x + x * camera().zoom),
      top: px(origin().y),
      width: px(width * camera().zoom),
      height: px(d.height * camera().zoom),
    };
  };
  function Chrome(props: ParentProps<{ help: () => void }>) {
    const percent = () => Number((camera().zoom * 100).toFixed(2)) + "%";
    return (
      <>
        <Show when={outline()}>
          <div class="cam-device" style={viewport()} />
        </Show>
        <Show when={rulers()}>
          <For each={["x", "y"] as const}>
            {(axis) => {
              const start = () => -origin()[axis] / camera().zoom;
              const length = () => (axis === "x" ? area().width + 20 : area().height + 20);
              const values = createMemo(
                () => ticks(start(), length(), camera().zoom).map((t) => t.value),
                { equals: (a, b) => a.length === b.length && a.every((v, i) => v === b[i]) },
              );
              return (
                <div
                  class={"cam-ruler cam-" + axis}
                  title={
                    axis === "x"
                      ? "Drag down for a horizontal guide"
                      : "Drag right for a vertical guide"
                  }
                  onPointerDown={(ev) => guide(ev, axis === "x" ? "y" : "x")}
                >
                  <For each={values()}>
                    {(value) => {
                      const offsetPx = () => (value - start()) * camera().zoom;
                      return (
                        <span
                          style={{
                            transform:
                              axis === "x"
                                ? `translate3d(${offsetPx()}px,0,0)`
                                : `translate3d(0,${offsetPx()}px,0)`,
                          }}
                        >
                          {value}
                        </span>
                      );
                    }}
                  </For>
                </div>
              );
            }}
          </For>
        </Show>
        <For each={guides()}>
          {(g, i) => (
            <div
              class={"cam-guide cam-" + g.axis}
              title={g.value + " px · Double-click to edit"}
              style={
                g.axis === "x"
                  ? { left: px(origin().x + g.value * camera().zoom) }
                  : { top: px(origin().y + g.value * camera().zoom) }
              }
              onPointerDown={(ev) => guide(ev, g.axis, i())}
              onDblClick={() => editGuide(i())}
            />
          )}
        </For>
        <div class="cam-status">
          {props.children}
          <Button aria-pressed={rulers() ? "true" : "false"} onClick={() => setRulers(!rulers())}>
            Rulers
          </Button>
          <Button
            aria-pressed={outline() ? "true" : "false"}
            onClick={() => setOutline(!outline())}
          >
            Viewport
          </Button>
          <Select
            label="Zoom"
            value={percent()}
            items={[
              "Fit scene",
              "Fit selection",
              "10%",
              "25%",
              "50%",
              "100%",
              "200%",
              "400%",
              "800%",
              "1600%",
            ]}
            change={(v) =>
              v.startsWith("Fit") ? fit(v === "Fit selection") : zoom(parseFloat(v) / 100)
            }
          />
          <Button
            aria-label="Keyboard shortcuts and workspace settings"
            title="Keyboard shortcuts and workspace settings"
            onClick={props.help}
          >
            ?
          </Button>
        </div>
      </>
    );
  }
  return {
    busy: () => locked || !!drag,
    cancel() {
      if (!before) return false;
      change(before.camera);
      setGuides(before.guides);
      stop();
      return true;
    },
    resetWorkspace() {
      clearTimeout(timer);
      timer = 0;
      stop();
      key = "";
      setGuides([]);
    },
    Chrome,
    guides,
    dispose,
    layout,
    sync,
    keydown,
    pan,
    panning,
    lock: (value: boolean) => {
      locked = value;
    },
    gutter,
  };
}
export type EditorCamera = ReturnType<typeof createCamera>;
