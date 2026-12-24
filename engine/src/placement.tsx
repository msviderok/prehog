/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createSignal, For, Show, onCleanup } from "solid-js";
import { ChevronDown, Magnet } from "lucide";
import { Action, Toggle, icon } from "./components/ui/Controls";
import type { AssetElement, Point, Rect } from "../../engine-bridge/layout-types";
import type { LayoutEditor } from "./layout-editor";
import type { EditorCamera } from "./camera";
import { edgeVelocity } from "./logic/camera";
import {
  features,
  newAsset,
  replaceImage,
  snap,
  uploadedName,
  type Source,
  type Result,
  type Targets,
} from "./logic/placement";
import { enclosing, layerBox, type Box } from "./logic/selection";
import { uploadElementId } from "./logic/layout-edit";
import { prepareItch } from "./layout-itch";
import { Button } from "./components/ui/Button";
import { NumericInput } from "./components/ui/Adjustment";
import { Checkbox } from "./components/ui/Checkbox";
import { Popover } from "./components/ui/Popover";

export function SnapTools(p: { editor: LayoutEditor }) {
  const [open, setOpen] = createSignal(false);
  const s = p.editor.placement.snapping;
  let trigger!: HTMLElement;
  return (
    <>
      <span class="tb-group edit" role="group" aria-label="Snapping">
        <Toggle tip="Snap to the grid" on={s.grid[0]()} change={s.grid[1]}>
          {icon(Magnet)}
        </Toggle>
        <Action
          class="button snap-trigger"
          data-variant="ghost"
          ref={(n) => (trigger = n)}
          tip="Grid step and snapping"
          aria-expanded={open() ? "true" : "false"}
          onClick={() => setOpen(!open())}
        >
          {s.step[0]()}
          {icon(ChevronDown)}
        </Action>
      </span>
      <Popover
        labelId="snap-title"
        open={open()}
        trigger={() => trigger}
        onCancel={() => setOpen(false)}
      >
        <strong id="snap-title">Snapping</strong>
        <For
          each={
            [
              ["grid", "Snap to grid"],
              ["visible", "Show grid"],
              ["objects", "Objects and guides"],
              ["pixels", "Whole pixels"],
            ] as const
          }
        >
          {([key, label]) => (
            <label class="lo-inline">
              <Checkbox checked={s[key][0]()} change={s[key][1]} />
              {label}
            </label>
          )}
        </For>
        <div class="snap-presets">
          <For each={[1, 2, 4, 8, 16, 32, 64]}>
            {(n) => (
              <Button
                aria-pressed={s.step[0]() === n ? "true" : "false"}
                onClick={() => s.step[1](n)}
              >
                {n}
              </Button>
            )}
          </For>
        </div>
        <label class="lo-inline">
          <NumericInput
            showLabel
            label="Step"
            unit="px"
            min={1}
            max={Number.MAX_SAFE_INTEGER}
            value={s.step[0]()}
            commit={s.step[1]}
          />
        </label>
        <small>Hold ⌘ to move freely</small>
      </Popover>
    </>
  );
}

type Ghost = {
  asset: AssetElement;
  src: string;
  width: number;
  naturalWidth: number;
  height: number;
  foot: Rect | null;
  replace: boolean;
};
type Hint = Result & { mode: string };
const pct = (n: number) => n + "%";

export function createPlacement(
  e: LayoutEditor,
  camera: EditorCamera,
  frame: () => DOMRect,
  clip: () => DOMRect,
  playing: () => boolean,
) {
  const tools = e.placement;
  const [ghost, setGhost] = createSignal<Ghost | null>(null);
  const [hint, setHint] = createSignal<Hint | null>(null);
  const [message, setMessage] = createSignal("");
  const zoom = () => frame().width / e.host.dimensions().width;
  const size = () => e.host.dimensions();
  const inside = (x: number, y: number) => {
    const c = clip(),
      g = camera.gutter();
    return x >= c.left + g && x < c.right && y >= c.top + g && y < c.bottom - camera.foot();
  };
  function targets(exclude: string[]): Targets {
    const floor = e.layout()!.floor,
      d = size();
    const out: Targets = {
      x: [0, 100, floor.left, floor.right],
      y: [0, 100, floor.top, floor.bottom],
    };
    for (const g of camera.guides())
      out[g.axis].push((g.value * 100) / (g.axis === "x" ? d.width : d.height));
    for (const a of e.layers.assets()) {
      if (exclude.includes(a.id) || a.disabled || e.layers.flags().hidden.includes(a.id)) continue;
      const image = a.upload ?? e.layers.image(a);
      if (!image) continue;
      const t = features(layerBox(a, image, d));
      out.x.push(...t.x);
      out.y.push(...t.y);
      if (a.plane === "floor") out.y.push(e.host.footY(a));
    }
    return out;
  }
  function solve(
    point: Point,
    box: Box,
    exclude: string[],
    bypass: boolean,
    mode: string,
    feet: number[] = [],
  ) {
    const moving = features(box);
    moving.x.unshift(point.x);
    moving.y.unshift(point.y, ...feet);
    const options = tools.options();
    const candidates = options.objects && !bypass ? targets(exclude) : { x: [], y: [] };
    const result = snap(point, moving, candidates, size(), zoom(), options, bypass);
    setHint({ ...result, mode: mode + (bypass ? " · Snap off" : "") });
    return result.point;
  }
  function move(group: AssetElement[], delta: Point, bypass: boolean) {
    const boxes = group.map((a) =>
      layerBox(a, a.upload ?? e.layers.image(a) ?? { width: 1, height: 1 }, size()),
    );
    const box = enclosing(boxes);
    if (!box) return delta;
    const point = { x: box.x + delta.x, y: box.y + delta.y };
    const snapped = solve(
      point,
      { ...box, ...point },
      group.map((a) => a.id),
      bypass,
      "Move",
      group.filter((a) => a.plane === "floor").map((a) => e.host.footY(a) + delta.y),
    );
    return { x: snapped.x - box.x, y: snapped.y - box.y };
  }
  function edge(axis: "x" | "y", point: Point, exclude: string[], bypass: boolean, mode: string) {
    const options = tools.options();
    const candidates = options.objects && !bypass ? targets(exclude) : { x: [], y: [] };
    const result = snap(
      point,
      { x: [point.x], y: [point.y] },
      candidates,
      size(),
      zoom(),
      options,
      bypass,
    );
    const value = result.point[axis];
    setHint({
      point: axis === "x" ? { x: value, y: point.y } : { x: point.x, y: value },
      guides: result.guides.filter((g) => g.axis === axis),
      mode: mode + (bypass ? " · Snap off" : ""),
    });
    return value;
  }
  function corner(point: Point, exclude: string[], bypass: boolean, mode: string) {
    return solve(point, { x: point.x, y: point.y, width: 0, height: 0 }, exclude, bypass, mode);
  }
  function boxMove(rect: Rect, delta: Point, exclude: string[], bypass: boolean) {
    const box: Box = {
      x: rect.x1 + delta.x,
      y: rect.y1 + delta.y,
      width: rect.x2 - rect.x1,
      height: rect.y2 - rect.y1,
    };
    const snapped = solve({ x: box.x, y: box.y }, box, exclude, bypass, "Move obstacle");
    return { x: snapped.x - rect.x1, y: snapped.y - rect.y1 };
  }
  let controller: AbortController | undefined,
    scroll = 0;
  function cancel() {
    if (!controller) {
      if (!message()) return false;
      setMessage("");
      return true;
    }
    tools.modifiers = () => {};
    controller.abort();
    controller = undefined;
    cancelAnimationFrame(scroll);
    scroll = 0;
    camera.lock(false);
    setGhost(null);
    setHint(null);
    setMessage("");
    return true;
  }
  tools.cancel = cancel;
  onCleanup(() => {
    cancel();
    tools.begin = () => {};
  });
  tools.begin = (source: Source, start?: PointerEvent) => {
    if (playing() || e.peek() || !e.layout() || e.session(e.scene()).busy) return;
    cancel();
    e.interaction.cancel();
    setMessage("");
    controller = new AbortController();
    const { signal } = controller,
      opts = { signal, capture: true };
    const scene = e.scene(),
      plane = tools.plane(),
      viewport = clip();
    let x = start?.clientX ?? (viewport.left + viewport.right + camera.gutter()) / 2,
      y = start?.clientY ?? (viewport.top + viewport.bottom + camera.gutter() - camera.foot()) / 2;
    let active = !start,
      stamp = false,
      busy = false,
      last = 0,
      alt = false,
      shift = false,
      bypass = false;
    let preview: Ghost | null = null;
    let prepared: ReturnType<typeof prepareItch> | undefined,
      footprint = source.upload?.footprint;
    function fail(error: unknown) {
      if (signal.aborted) return;
      cancel();
      setMessage(
        String(
          (error as { data?: string }).data ??
            (error instanceof Error ? error.message : "Unable to place image."),
        ),
      );
    }
    function activate() {
      camera.lock(true);
      active = true;
      if (source.itch) {
        prepared = prepareItch(source.itch, signal);
        prepared.then((data) => {
          footprint = data.footprint;
          if (!signal.aborted && !busy) paint();
        }, fail);
      }
    }
    function paint() {
      if (signal.aborted || !active || busy) return;
      if (scene !== e.scene() || playing() || !e.layout() || e.peek()) return void cancel();
      const f = e.host.frame(),
        d = size();
      const point = { x: ((x - f.left) * 100) / f.width, y: ((y - f.top) * 100) / f.height };
      if (
        !inside(x, y) ||
        !f.width ||
        !f.height ||
        point.x < 0 ||
        point.y < 0 ||
        point.x > 100 ||
        point.y > 100
      ) {
        preview = null;
        setGhost(null);
        setHint(null);
        setMessage(
          inside(x, y) ? "Outside scene · Esc to cancel" : "Drag onto the scene · Esc to cancel",
        );
        return;
      }
      setMessage("");
      const target = shift
        ? e.host
            .elementsAt(x, y)
            .filter(e.layers.eligible)
            .map((id) => e.layers.assets().find((a) => a.id === id))
            .find(Boolean)
        : undefined;
      let asset: AssetElement;
      if (target) {
        asset = replaceImage(target, source);
        setHint({ point: { x: asset.x, y: asset.y }, guides: [], mode: "Replace" });
      } else {
        const initial = newAsset(source, plane, point, d, "preview");
        const anchor = !start
          ? point
          : solve(
              point,
              layerBox(initial, source, d),
              [],
              bypass,
              (alt || stamp ? "Stamp" : "Place") + " · " + plane,
            );
        asset = newAsset(source, plane, anchor, d, "preview");
      }
      const foot =
        asset.plane === "backdrop"
          ? null
          : asset.obstacle?.box === "drawn"
            ? asset.obstacle.rect
            : e.host.previewFootprint(asset, {
                width: source.width,
                height: source.height,
                footprint,
              });
      preview = {
        asset,
        src: source.src,
        naturalWidth: source.width,
        width: ((asset.width ?? source.width) * asset.scale * 100) / d.width,
        height: ((asset.height ?? source.height) * asset.scale * 100) / d.height,
        foot,
        replace: !!target,
      };
      setGhost(preview);
    }
    function pan(now: number) {
      scroll = 0;
      if (signal.aborted || !active || busy || stamp || !inside(x, y)) return;
      const c = clip(),
        g = camera.gutter(),
        dt = Math.min(40, now - last) / 1000;
      last = now;
      const dx = edgeVelocity(x - c.left - g, c.width - g) * dt,
        dy = edgeVelocity(y - c.top - g, c.height - g - camera.foot()) * dt;
      if (dx || dy) {
        camera.pan(dx, dy);
        scroll = requestAnimationFrame((t) => {
          paint();
          pan(t);
        });
      }
    }
    function track(ev: PointerEvent) {
      x = ev.clientX;
      y = ev.clientY;
      alt = ev.altKey;
      shift = ev.shiftKey;
      bypass = ev.metaKey || ev.ctrlKey;
      if (!active && start && Math.hypot(x - start.clientX, y - start.clientY) >= 4) activate();
      paint();
    }
    async function commit() {
      if (signal.aborted || busy) return;
      if (!preview) {
        cancel();
        return;
      }
      cancelAnimationFrame(scroll);
      scroll = 0;
      const drop = preview,
        repeat = alt || stamp;
      const draft = e.session(scene),
        base = draft.snapshot;
      busy = true;
      try {
        if (prepared) {
          setMessage("Uploading image…");
          const upload = await (await prepared).upload(e.backend);
          if (signal.aborted) return;
          source = { ...source, upload, name: uploadedName(upload), itch: undefined };
          prepared = undefined;
          e.refreshUploads();
        }
        if (signal.aborted) return;
        if (
          e.scene() !== scene ||
          draft.busy ||
          draft.snapshot !== base ||
          !e.layout() ||
          playing()
        )
          throw new Error("Scene changed. Place the asset again.");
        const element = replaceImage(drop.asset, source);
        if (!drop.replace)
          element.id = source.upload
            ? uploadElementId(e.layout()!.elements, source.upload.sha256)
            : crypto.randomUUID();
        e.edit({ type: drop.replace ? "replace" : "add", element });
        e.select(element.id);
        if (!repeat) return void cancel();
        busy = false;
        stamp = true;
        paint();
      } catch (error) {
        fail(error);
      }
    }
    window.addEventListener("blur", cancel, opts);
    window.addEventListener("pointercancel", cancel, opts);
    if (!start) {
      activate();
      paint();
      void commit();
      return;
    }
    window.addEventListener(
      "pointermove",
      (ev) => {
        if (busy || (!stamp && ev.pointerId !== start.pointerId)) return;
        track(ev);
        if (active && !scroll) {
          last = performance.now();
          scroll = requestAnimationFrame(pan);
        }
      },
      opts,
    );
    window.addEventListener(
      "pointerdown",
      (ev) => {
        if (!stamp) return;
        if (!inside(ev.clientX, ev.clientY) || ev.button !== 0) {
          cancel();
          return;
        }
        ev.preventDefault();
        ev.stopImmediatePropagation();
        track(ev);
      },
      opts,
    );
    window.addEventListener(
      "pointerup",
      (ev) => {
        if (busy || (!stamp && ev.pointerId !== start.pointerId)) return;
        if (!active) return void cancel();
        track(ev);
        void commit();
      },
      opts,
    );
    function modifiers(ev: KeyboardEvent) {
      if (!active || busy) return;
      alt = ev.altKey;
      shift = ev.shiftKey;
      bypass = ev.ctrlKey || ev.metaKey;
      paint();
    }
    tools.modifiers = modifiers;
    window.addEventListener("keyup", modifiers, opts);
  };
  function Art() {
    // At overview zoom show major lines only, always multiples of the saved step.
    const step = () => tools.options().step * zoom();
    const interval = () => step() * Math.max(1, Math.ceil(4 / step())) + "px";
    return (
      <>
        <Show when={tools.snapping.visible[0]() && step() > 0}>
          <div
            class="place-grid"
            style={{
              "background-size": interval() + " " + interval(),
            }}
          />
        </Show>
        <Show when={ghost()}>
          {(g) => {
            const a = () => g().asset;
            return (
              <>
                <div
                  class="place-ghost"
                  style={{
                    left: pct(a().x),
                    top: pct(a().y),
                    width: pct(g().width),
                    height: pct(g().height),
                    opacity: 0.72 * (a().opacity ?? 1),
                    filter: `brightness(${a().brightness ?? 1}) hue-rotate(${a().hue ?? 0}deg) sepia(${a().sepia ?? 0}) blur(${(a().blur ?? 0) * zoom()}px)`,
                    transform:
                      "rotate(" +
                      (a().rotate ?? 0) +
                      "deg) skewX(" +
                      (a().skew ?? 0) +
                      "deg) scale(" +
                      (a().flipX ? -1 : 1) +
                      "," +
                      (a().stretchY ?? 1) +
                      ")",
                    "background-image": "url(" + JSON.stringify(g().src) + ")",
                    "background-repeat":
                      a().repeat === "both"
                        ? "repeat"
                        : a().repeat === "x"
                          ? "repeat-x"
                          : a().repeat === "y"
                            ? "repeat-y"
                            : "no-repeat",
                    "background-size": a().tile
                      ? a().tile + "% auto"
                      : a().repeat && a().repeat !== "none"
                        ? "auto"
                        : "100% 100%",
                  }}
                />
                <Show when={g().foot}>
                  {(f) => (
                    <div
                      class="place-foot"
                      style={{
                        left: pct(f().x1),
                        top: pct(f().y1),
                        width: pct(f().x2 - f().x1),
                        height: pct(f().y2 - f().y1),
                      }}
                    />
                  )}
                </Show>
              </>
            );
          }}
        </Show>
        <Show when={hint()}>
          {(h) => (
            <>
              <For each={h().guides}>
                {(g) => (
                  <div
                    class="place-guide"
                    data-axis={g.axis}
                    style={g.axis === "x" ? { left: pct(g.value) } : { top: pct(g.value) }}
                  />
                )}
              </For>
              <div class="place-anchor" style={{ left: pct(h().point.x), top: pct(h().point.y) }} />
            </>
          )}
        </Show>
      </>
    );
  }
  return {
    Art,
    hint,
    message,
    move,
    edge,
    corner,
    boxMove,
    clear: () => setHint(null),
    replacing: () => (ghost()?.replace ? ghost()?.asset.id : null),
  };
}
