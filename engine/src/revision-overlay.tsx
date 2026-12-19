/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { For, Show, createMemo } from "solid-js";
import type { Layout, Perspective, Rect } from "../../engine-bridge/layout-types";
import { sceneChanges } from "../../engine-bridge/revision";
import type { LayoutEditor } from "./layout-editor";
import { comparison } from "./logic/revision-diff";

type Item = Layout["elements"][number];
const point = (x: number, y: number) => ({ left: x + "%", top: y + "%" });
const box = (r: Rect) => ({
  ...point(r.x1, r.y1),
  width: r.x2 - r.x1 + "%",
  height: r.y2 - r.y1 + "%",
});

export function RevisionOverlay(props: { editor: LayoutEditor; inset: number }) {
  const e = props.editor;
  const states = createMemo(() => {
    const snapshot = e.peek()?.snapshot,
      layout = e.layout(),
      perspective = e.perspective();
    if (!snapshot || !layout || !perspective) return;
    const before = comparison(layout, perspective, snapshot);
    const changes = sceneChanges(before.layout, layout);
    return { before, after: { layout, perspective }, changes };
  });
  function bounds(item: Item) {
    if (item.kind === "encounter") return { ...item, width: 0, height: 0 };
    const size = e.host.dimensions(),
      image = item.upload ?? e.layers.image(item);
    return {
      x: item.x,
      y: item.y,
      width: (100 * (item.width ?? image?.width ?? 1) * item.scale) / size.width,
      height: (100 * (item.height ?? image?.height ?? 1) * item.scale) / size.height,
    };
  }
  function outline(item: Item, historical: boolean, sign: string) {
    const b = bounds(item);
    if (item.kind === "encounter")
      return (
        <b class="rev-mark" style={point(b.x, b.y)}>
          {sign}
        </b>
      );
    const src = item.upload?.url ?? e.layers.image(item)?.src;
    return (
      <div
        class="rev-art"
        style={{
          ...point(b.x, b.y),
          width: b.width + "%",
          height: b.height + "%",
          transform: `rotate(${item.rotate ?? 0}deg) skewX(${item.skew ?? 0}deg) scaleY(${item.stretchY ?? 1})`,
        }}
      >
        {historical && src && (
          <div
            class="rev-ghost"
            style={{
              "background-image": "url(" + JSON.stringify(src) + ")",
              "background-size": item.tile ? item.tile + "% auto" : "100% 100%",
              "background-repeat":
                item.repeat === "both"
                  ? "repeat"
                  : item.repeat === "x"
                    ? "repeat-x"
                    : item.repeat === "y"
                      ? "repeat-y"
                      : "no-repeat",
              transform: item.flipX ? "scaleX(-1)" : undefined,
            }}
          />
        )}
        {sign && <b class="rev-mark">{sign}</b>}
      </div>
    );
  }
  function geometry(layout: Layout, perspective: Perspective) {
    const { floor: f, spawn } = layout;
    return (
      <>
        <div class="rev-floor" style={box({ x1: f.left, x2: f.right, y1: f.top, y2: f.bottom })} />
        <div class="rev-spawn" style={point(spawn.x, spawn.y)}>
          +
        </div>
        <For each={layout.elements}>
          {(item) => {
            if (item.kind === "encounter")
              return (
                <>
                  <div class="rev-trigger" style={box(item.trigger)} />
                  <div class="rev-pin" style={point(item.x, item.y)} />
                </>
              );
            if (item.disabled || !item.obstacle) return null;
            const rect = item.obstacle.box === "drawn" ? item.obstacle.rect : e.spriteRect(item);
            return rect && <div class="rev-hit" style={box(rect)} />;
          }}
        </For>
        <For each={f.top === f.bottom ? (["near"] as const) : (["far", "near"] as const)}>
          {(anchor) => (
            <div class="rev-anchor" style={{ top: (anchor === "far" ? f.top : f.bottom) + "%" }}>
              <span style={{ left: props.inset + "px" }}>
                {anchor === "far" ? "Far" : "Near"} {perspective[anchor].scale}×
              </span>
            </div>
          )}
        </For>
      </>
    );
  }
  return (
    <Show when={states()}>
      {(data) => (
        <div class="revision-overlay" aria-hidden="true">
          <div class="rev-old">
            <For each={data().changes.removed}>{(item) => outline(item, true, "−")}</For>
            <For each={data().changes.changed}>{(pair) => outline(pair.previous, true, "")}</For>
            {geometry(data().before.layout, data().before.perspective)}
          </div>
          <div class="rev-new">
            <For each={data().changes.added}>{(item) => outline(item, false, "+")}</For>
            <For each={data().changes.changed}>{(pair) => outline(pair.item, false, "")}</For>
            {geometry(data().after.layout, data().after.perspective)}
          </div>
          <svg class="rev-moves">
            <For each={data().changes.changed}>
              {({ previous, item }) => {
                if (previous.x === item.x && previous.y === item.y) return null;
                const a = bounds(previous),
                  b = bounds(item);
                const x1 = a.x + a.width / 2 + "%",
                  y1 = a.y + a.height / 2 + "%",
                  x2 = b.x + b.width / 2 + "%",
                  y2 = b.y + b.height / 2 + "%";
                return (
                  <g>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} />
                    <circle cx={x1} cy={y1} r="4" class="rev-old" />
                    <circle cx={x2} cy={y2} r="4" class="rev-new" />
                  </g>
                );
              }}
            </For>
          </svg>
        </div>
      )}
    </Show>
  );
}
