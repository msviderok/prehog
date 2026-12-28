/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { X } from "lucide";
import type { AssetElement } from "../../engine-bridge/layout-types";
import { Action, Segments, icon } from "./components/ui/Controls";
import { Button } from "./components/ui/Button";
import { onCancel } from "./components/ui/gesture";
import type { EngineHost } from "./host";
import type { LayoutEditor } from "./layout-editor";
import { backToFront, place, step, type Layer } from "./logic/depth";
import { applyEdit, type LayoutEdit } from "./logic/layout-edit";
import { layerBox } from "./logic/selection";
import { Picture } from "./picture";
import { elementName } from "./scenery";

const px = (n: number) => n + "px";
const pct = (n: number) => n + "%";

/** From the farthest (0) to the nearest (1). */
const shade = (t: number) =>
  `color-mix(in oklch decreasing hue, var(--far), var(--near) ${Math.round(t * 100)}%)`;

export type DepthRow = Layer & { asset: AssetElement; t: number };

/** How deep everything on screen stands: 0 is the back of the scene, 100 the front. */
export function createDepth(
  e: LayoutEditor,
  engine: EngineHost,
  frame: () => DOMRect,
  clip: () => DOMRect,
  hog: () => { depth: number; x: number } | null,
) {
  const layer = (asset: AssetElement): Layer & { asset: AssetElement } => ({
    id: asset.id,
    asset,
    depth: asset.depthY ?? e.host.footY(asset),
  });
  const floor = createMemo(() =>
    e.depth()
      ? e.layers
          .assets()
          .filter((a) => a.plane === "floor" && !a.disabled)
          .filter((a) => !e.layers.flags().hidden.includes(a.id))
      : [],
  );
  const inView = (asset: AssetElement) => {
    const f = frame(),
      c = clip();
    if (!f.width) return false;
    const box = layerBox(
      asset,
      asset.upload ?? e.layers.image(asset) ?? { width: 1, height: 1 },
      e.host.dimensions(),
    );
    const left = f.left + (box.x * f.width) / 100,
      top = f.top + (box.y * f.height) / 100;
    return (
      left < c.right &&
      left + (box.width * f.width) / 100 > c.left &&
      top < c.bottom &&
      top + (box.height * f.height) / 100 > c.top
    );
  };
  /** The one that is dragged stays in the list wherever it goes. */
  const [dragged, setDragged] = createSignal<string | null>(null);
  const rows = createMemo((): DepthRow[] => {
    const seen = backToFront(
      floor()
        .filter((a) => a.id === dragged() || inView(a))
        .map(layer),
    );
    return seen.map((row, i) => ({ ...row, t: seen.length < 2 ? 1 : i / (seen.length - 1) }));
  });
  /** With the scenery that the game keeps fixed. */
  const backdrop = createMemo(() =>
    e.depth() === "tilt"
      ? (e.layout()?.elements ?? [])
          .filter((a) => a.kind === "asset")
          .filter((a) => a.plane === "backdrop" && !a.disabled && inView(a))
      : [],
  );
  const edit = (changes: readonly Layer[]): LayoutEdit => ({
    type: "batch",
    edits: changes.map(({ id, depth }) => ({ type: "asset", id, fields: { depthY: depth } })),
  });
  /** What it is compared with: everything around it, or the whole scene if it is out of sight. */
  const around = (id: string) =>
    rows().some((row) => row.id === id) ? rows() : floor().map(layer);
  function move(id: string, by: -1 | 1) {
    const changes = step(around(id), id, by);
    if (changes.length) e.edit(edit(changes));
  }
  const ends = (id: string) => {
    const sorted = backToFront(around(id));
    const at = sorted.findIndex((row) => row.id === id);
    return { first: at <= 0, last: at === sorted.length - 1 };
  };

  let list!: HTMLDivElement;
  let drag: AbortController | undefined;
  onCleanup(() => drag?.abort());
  function reorder(event: PointerEvent, id: string) {
    if (event.button !== 0 || drag || !e.layers.eligible(id)) return;
    const base = e.layout();
    if (!base) return;
    event.preventDefault();
    const layers = rows().map(({ id: key, depth }) => ({ id: key, depth }));
    const middles = [...list.querySelectorAll<HTMLElement>("[data-depth-row]")]
      .filter((node) => node.dataset.depthRow !== id)
      .map((node) => {
        const r = node.getBoundingClientRect();
        return r.top + r.height / 2;
      });
    let changes: Layer[] = [];
    let moved = false;
    const controller = new AbortController();
    drag = controller;
    setDragged(id);
    const options = { capture: true, signal: controller.signal };
    function finish(commit: boolean) {
      controller.abort();
      drag = undefined;
      setDragged(null);
      e.setGesture(null);
      if (!commit) return;
      if (!moved) e.layers.pick(id, event.shiftKey);
      else if (changes.length) e.edit(edit(changes));
    }
    window.addEventListener(
      "pointermove",
      (next) => {
        if (next.pointerId !== event.pointerId) return;
        if (!moved && Math.abs(next.clientY - event.clientY) < 4) return;
        moved = true;
        changes = place(layers, id, middles.filter((y) => y < next.clientY).length);
        e.setGesture(changes.length ? applyEdit(base!, edit(changes), e.host.locked()) : null);
      },
      options,
    );
    window.addEventListener(
      "pointerup",
      (end) => {
        if (end.pointerId === event.pointerId) finish(true);
      },
      options,
    );
    onCancel(event, controller.signal, () => finish(false));
  }

  /** From the back to the front, with the hedgehog where it stands now. */
  function Ladder() {
    const ahead = () => {
      const at = hog();
      return at ? rows().filter((row) => row.depth > at.depth).length : -1;
    };
    const Hog = () => (
      <div class="depth-hog" aria-label="The hedgehog stands here">
        <i style={{ "background-image": `url("${engine.ghost().src}")` }} />
        Hedgehog
      </div>
    );
    return (
      <div class="depth-list" role="group" aria-label="Depth">
        <div class="depth-top">
          <Segments label="View" value={e.depth() ?? ""}>
            <For each={["colour", "tilt"] as const}>
              {(mode) => (
                <Button
                  aria-pressed={e.depth() === mode ? "true" : "false"}
                  onClick={() => e.setDepth(mode)}
                >
                  {mode === "colour" ? "Colour" : "Tilt"}
                </Button>
              )}
            </For>
          </Segments>
          <Action
            data-variant="ghost"
            data-size="icon-sm"
            tip="Close"
            hint="Esc"
            onClick={() => e.setDepth(null)}
          >
            {icon(X)}
          </Action>
        </div>
        <small>Back</small>
        <div class="depth-rows" ref={(node) => (list = node)}>
          <For each={rows()} keyed={(row) => row.id}>
            {(row, i) => (
              <>
                <Show when={rows().length - i() === ahead()}>
                  <Hog />
                </Show>
                <Button
                  class="depth-row"
                  data-depth-row={row().id}
                  data-dragged={dragged() === row().id ? "" : undefined}
                  aria-pressed={e.layers.ids().includes(row().id) ? "true" : "false"}
                  disabled={!e.layers.eligible(row().id)}
                  style={{ "--c": shade(row().t), "--z": px(20 + row().t * 16) }}
                  onPointerDown={(event) => reorder(event, row().id)}
                  onClick={(event: MouseEvent) => {
                    // The pointer has done it already.
                    if (!event.detail) e.layers.pick(row().id, event.shiftKey);
                  }}
                  onPointerEnter={() => {
                    if (e.layers.eligible(row().id)) e.setHovered(row().id);
                  }}
                  onPointerLeave={() => e.setHovered(null)}
                >
                  <img
                    src={row().asset.upload?.url ?? e.layers.image(row().asset)?.src}
                    alt=""
                    draggable="false"
                  />
                  <span>{elementName(row().asset)}</span>
                </Button>
              </>
            )}
          </For>
          <Show when={ahead() === 0}>
            <Hog />
          </Show>
        </div>
        <small>Front</small>
      </div>
    );
  }

  /** Where each object is passed: the hedgehog is behind it above the line, and in front of it below. */
  const Lines = (props: { drag: (event: PointerEvent, row: DepthRow) => void }) => (
    <For each={rows()} keyed={(row) => row.id}>
      {(row) => {
        const box = () =>
          layerBox(
            row().asset,
            row().asset.upload ?? e.layers.image(row().asset) ?? { width: 1, height: 1 },
            e.host.dimensions(),
          );
        const on = () => e.selection() === row().id;
        return (
          <div
            class="depth-line"
            data-on={on() ? "" : undefined}
            data-fixed={e.layers.eligible(row().id) ? undefined : ""}
            title={elementName(row().asset)}
            style={{
              "--c": shade(row().t),
              left: pct(box().x - 0.4),
              width: pct(box().width + 0.8),
              top: pct(row().depth),
            }}
            onPointerDown={(event) => props.drag(event, row())}
          >
            <Show when={on()}>
              <b>{elementName(row().asset)}</b>
            </Show>
          </div>
        );
      }}
    </For>
  );

  /** The scene pulled apart, one sheet per object. A copy: the scene itself stays as it is. */
  function Tilt(props: { frameStyle: Record<string, string>; foot: number }) {
    const sheets = createMemo(() => {
      const at = hog();
      const all: { id: string; row?: DepthRow }[] = rows().map((row) => ({ id: row.id, row }));
      if (at) {
        const index = rows().filter((row) => row.depth <= at.depth).length;
        all.splice(index, 0, { id: "hedgehog" });
      }
      return all;
    });
    const gap = () => Math.min(90, 640 / Math.max(1, sheets().length));
    const z = (index: number) => px((index - sheets().length / 2) * gap());
    return (
      <div
        class="tilt"
        style={{ bottom: px(props.foot) }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.stopPropagation();
          e.select(null);
        }}
      >
        <div class="tilt-space">
          <div class="tilt-sheet tilt-back" style={{ transform: `translateZ(${z(-1)})` }}>
            <div class="tilt-frame" style={props.frameStyle}>
              <For each={backdrop()} keyed={(a) => a.id}>
                {(item) => <Picture editor={e} item={item()} />}
              </For>
            </div>
          </div>
          <For each={sheets()} keyed={(sheet) => sheet.id}>
            {(sheet, i) => (
              <div
                class="tilt-sheet"
                data-on={e.layers.ids().includes(sheet().id) ? "" : undefined}
                data-hover={e.hovered() === sheet().id ? "" : undefined}
                style={{
                  "--c": sheet().row ? shade(sheet().row!.t) : "var(--foreground)",
                  transform: `translateZ(${z(i())})`,
                }}
              >
                <div class="tilt-frame" style={props.frameStyle}>
                  <Show
                    when={sheet().row}
                    fallback={
                      <Show when={hog()}>
                        {(at) => (
                          <div
                            class="lo-hog tilt-hog"
                            style={{
                              left: pct(at().x),
                              top: pct(at().depth),
                              width: pct(engine.ghost().width),
                              height: pct(engine.ghost().height),
                              "background-image": `url("${engine.ghost().src}")`,
                              "background-size": "8600% 100%",
                            }}
                          />
                        )}
                      </Show>
                    }
                  >
                    {(row) => (
                      <Picture
                        editor={e}
                        item={row().asset}
                        onPointerDown={(event) => {
                          if (event.button !== 0 || !e.layers.eligible(row().id)) return;
                          event.preventDefault();
                          event.stopPropagation();
                          e.layers.pick(row().id, event.shiftKey);
                        }}
                      />
                    )}
                  </Show>
                </div>
              </div>
            )}
          </For>
        </div>
      </div>
    );
  }

  /** Colours the real scene, so what covers what stays true. */
  const paint = (selector: (id: string) => string, root: string) =>
    e.depth() !== "colour"
      ? ""
      : root +
        ' [data-layout-plane="backdrop"]{filter:brightness(.4)!important}' +
        rows()
          .map(
            ({ id, t }) =>
              selector(id) +
              `{filter:grayscale(1) sepia(1) hue-rotate(${Math.round(170 * (1 - t))}deg) saturate(2.4)!important}`,
          )
          .join("");

  return { rows, move, ends, Ladder, Lines, Tilt, paint };
}
export type Depth = ReturnType<typeof createDepth>;
