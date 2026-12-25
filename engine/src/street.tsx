/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createMemo, createSignal, For, Show } from "solid-js";
import type { AssetElement, Point } from "../../engine-bridge/layout-types";
import type { LayoutEditor } from "./layout-editor";
import { resizeHandle } from "./components/ui/gesture";
import { elementName } from "./scenery";
import { layerBox } from "./logic/selection";

const pct = (n: number) => n + "%";
const px = (n: number) => n + "px";

/** The whole scene in one strip. The bright part is on screen: drag it, or press anywhere to go there. */
export function Street(props: {
  editor: LayoutEditor;
  size: { width: number; height: number };
  shown: { from: number; to: number };
  /** null while they are in another scene. */
  player: Point | null;
  travel: (percent: number) => void;
}) {
  const e = props.editor;
  let strip!: HTMLDivElement;
  const drag = resizeHandle();
  const [grabbed, setGrabbed] = createSignal(false);
  const [name, setName] = createSignal<{ x: number; text: string } | null>(null);
  /** At least the lower 45% of the scene, where everything stands. */
  const scale = () => {
    const { width, height } = e.host.dimensions();
    return Math.min(props.size.width / width, props.size.height / (0.45 * height));
  };
  /** From the bottom of the strip, in px. A point in the scene, but never cut off. */
  const above = (y: number) =>
    Math.min(
      props.size.height - 5,
      Math.max(5, ((100 - y) / 100) * e.host.dimensions().height * scale()),
    );
  const assets = createMemo(() => {
    const floor = (a: AssetElement) =>
      a.plane === "floor" ? (a.depthY ?? e.host.footY(a)) + 1 : 0;
    return (e.layout()?.elements ?? [])
      .filter((a) => a.kind === "asset")
      .filter((a) => !a.disabled)
      .sort((a, b) => floor(a) - floor(b));
  });
  const encounters = createMemo(() => e.elements().filter((a) => a.kind === "encounter"));
  const at = (event: PointerEvent | WheelEvent) => {
    const r = strip.getBoundingClientRect();
    return ((event.clientX - r.left) * 100) / r.width;
  };
  const middle = () => (props.shown.from + props.shown.to) / 2;
  /** Where the selection, or whatever is under the pointer, stands on the street. */
  const marks = createMemo(() => {
    const ids = [...new Set([...e.layers.ids(), e.selection(), e.hovered()])];
    const scene = e.host.dimensions();
    return ids.flatMap((id) => {
      const a = e.elements().find((item) => item.id === id);
      if (!a) return [];
      const selected = e.hovered() !== a.id || e.selection() === a.id;
      if (a.kind === "encounter")
        return [{ x: a.trigger.x1, width: a.trigger.x2 - a.trigger.x1, selected }];
      if (a.kind === "obstacle") return [{ x: a.x, width: a.width, selected }];
      const box = layerBox(a, a.upload ?? e.layers.image(a) ?? { width: 1, height: 1 }, scene);
      return [{ x: box.x, width: box.width, selected }];
    });
  });
  return (
    <div
      class="street"
      style={{ height: px(props.size.height) }}
      onWheel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const by = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        props.travel(middle() + (by * 100) / strip.offsetWidth / 3);
      }}
    >
      <div
        class="street-strip"
        role="slider"
        tabindex="0"
        aria-label="Position along the scene"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(middle())}
        ref={(node) => (strip = node)}
        data-grabbed={grabbed() ? "" : undefined}
        style={{ width: px(Math.round(e.host.dimensions().width * scale())) }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.stopPropagation();
          const p = at(event);
          const inside =
            p >= props.shown.from && p <= props.shown.to && props.shown.to - props.shown.from < 90;
          const offset = inside ? middle() - p : 0;
          const before = middle();
          if (!inside) props.travel(p);
          setGrabbed(true);
          setName(null);
          const done = () => setGrabbed(false);
          drag(
            event,
            (move) => props.travel(at(move) + offset),
            done,
            () => {
              props.travel(before);
              done();
            },
          );
        }}
        onPointerMove={(event) => {
          if (grabbed()) return;
          const p = at(event);
          const near = encounters()
            .map((a) => ({ a, distance: Math.abs(a.x - p) }))
            .sort((a, b) => a.distance - b.distance)[0];
          const r = strip.getBoundingClientRect();
          setName(
            near && (near.distance * r.width) / 100 < 24
              ? { x: near.a.x, text: elementName(near.a) }
              : null,
          );
        }}
        onPointerLeave={() => setName(null)}
        onKeyDown={(event) => {
          const page = (props.shown.to - props.shown.from) * (event.shiftKey ? 1 : 0.25);
          const next = {
            ArrowLeft: middle() - page,
            ArrowRight: middle() + page,
            Home: 0,
            End: 100,
          }[event.key];
          if (next === undefined) return;
          event.preventDefault();
          props.travel(next);
        }}
      >
        <div class="street-clip">
          <div class="street-view" style={{ height: px(e.host.dimensions().height * scale()) }}>
            <For each={assets()} keyed={(a) => a.id}>
              {(item) => {
                const image = () => item().upload ?? e.layers.image(item());
                const src = () => item().upload?.url ?? e.layers.image(item())?.src;
                const size = () => {
                  const a = item();
                  const scene = e.host.dimensions();
                  return {
                    width: pct(((a.width ?? image()?.width ?? 1) * a.scale * 100) / scene.width),
                    height: pct(
                      ((a.height ?? image()?.height ?? 1) * a.scale * 100) / scene.height,
                    ),
                  };
                };
                return (
                  <img
                    alt=""
                    draggable="false"
                    src={src()}
                    style={{
                      ...size(),
                      left: pct(item().x),
                      top: pct(item().y),
                      transform: `rotate(${item().rotate ?? 0}deg) skewX(${item().skew ?? 0}deg) scale(${item().flipX ? -1 : 1}, ${item().stretchY ?? 1})`,
                    }}
                  />
                );
              }}
            </For>
          </div>
        </div>
        <i class="street-shade" style={{ left: 0, width: pct(props.shown.from) }} />
        <i class="street-shade" style={{ right: 0, width: pct(100 - props.shown.to) }} />
        <i
          class="street-window"
          style={{ left: pct(props.shown.from), width: pct(props.shown.to - props.shown.from) }}
        />
        <For each={encounters()} keyed={(a) => a.id}>
          {(item) => <i class="street-pin" style={{ left: pct(item().x) }} />}
        </For>
        <For each={marks()} keyed={false}>
          {(mark) => (
            <i
              class="street-mark"
              data-selected={mark().selected ? "" : undefined}
              style={{ left: pct(mark().x), width: pct(mark().width) }}
            />
          )}
        </For>
        <Show when={props.player}>
          {(foot) => (
            <i class="street-player" style={{ left: pct(foot().x), bottom: px(above(foot().y)) }} />
          )}
        </Show>
        <Show when={name()}>
          {(label) => (
            <span class="street-name" style={{ left: pct(label().x) }}>
              {label().text}
            </span>
          )}
        </Show>
      </div>
    </div>
  );
}
