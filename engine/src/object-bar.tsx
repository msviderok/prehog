/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createSignal, onCleanup, Show } from "solid-js";
import {
  AlignStartVertical,
  BringToFront,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  Lock,
  LockOpen,
  SendToBack,
} from "lucide";
import {
  obstacleRect,
  type AssetElement,
  type EncounterElement,
  type ObstacleElement,
} from "../../engine-bridge/layout-types";
import { AlignTools } from "./align-tools";
import { assetEdits, boxEdit, triggerEdit } from "./asset-edits";
import { Button } from "./components/ui/Button";
import { Action, icon } from "./components/ui/Controls";
import { Flyout } from "./components/ui/Flyout";
import type { Depth } from "./depth-view";
import type { LayoutEditor } from "./layout-editor";
import { BoxModes, Num } from "./layout-inspector";

const ghost = { "data-variant": "ghost", "data-size": "icon" } as const;
const far = 1e6;
const width = { label: "W", min: 1, max: far, step: 1, digits: 0 };
const height = { ...width, label: "H" };
const between = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(Math.max(min, max), n));

/** The few things that are changed most, next to the object. Everything else is a double-click away. */
export function ObjectBar(props: {
  editor: LayoutEditor;
  depth: Depth;
  /** Around the selection, in the window. */
  at: DOMRect;
  /** What the bar stays inside. */
  within: DOMRect;
}) {
  const e = props.editor;
  const l = e.layers;
  const [size, setSize] = createSignal({ width: 0, height: 0 });
  const watch = new ResizeObserver(([entry]) => {
    const node = entry!.target as HTMLElement;
    setSize({ width: node.offsetWidth, height: node.offsetHeight });
  });
  onCleanup(() => watch.disconnect());
  const place = () => {
    const { at, within } = props;
    const bar = size();
    const margin = 6;
    const left = between(
      at.left + at.width / 2 - bar.width / 2,
      within.left + margin,
      within.right - bar.width - margin,
    );
    // There is nothing to point at while the scene is pulled apart.
    const above = at.top - bar.height - 14;
    const top =
      e.depth() === "tilt"
        ? within.bottom - bar.height - margin
        : above >= within.top + margin
          ? above
          : between(at.bottom + 14, within.top + margin, within.bottom - bar.height - margin);
    return {
      left: Math.round(left) + "px",
      top: Math.round(top) + "px",
      visibility: bar.width ? undefined : "hidden",
    } as const;
  };
  const one = <K extends "asset" | "encounter" | "obstacle">(kind: K) => {
    const item = e.selected();
    return l.selected().length < 2 && item?.kind === kind ? item : null;
  };
  const Duplicate = () => (
    <Action {...ghost} tip="Duplicate" hint="⌘D" onClick={() => e.transfer("d")}>
      {icon(Copy)}
    </Action>
  );
  const LockIt = () => (
    <Action {...ghost} tip="Lock" onClick={e.lock}>
      {icon(Lock)}
    </Action>
  );

  function Asset(p: { item: AssetElement }) {
    const change = assetEdits(e, () => p.item);
    const backdrop = () => l.assets().filter((a) => a.plane === "backdrop");
    const order = (target: string) => e.edit({ type: "order", id: p.item.id, target });
    return (
      <>
        <div class="bar-row">
          <Num editor={e} spec={width} value={change.width()} edit={change.side("width")} />
          <Num editor={e} spec={height} value={change.height()} edit={change.side("height")} />
          <i />
          <Show
            when={p.item.plane === "floor"}
            fallback={
              <>
                <Action
                  {...ghost}
                  tip="Bring to front"
                  disabled={backdrop().at(-1)?.id === p.item.id}
                  onClick={() => order(backdrop().at(-1)!.id)}
                >
                  {icon(BringToFront)}
                </Action>
                <Action
                  {...ghost}
                  tip="Send to back"
                  disabled={backdrop()[0]?.id === p.item.id}
                  onClick={() => order(backdrop()[0]!.id)}
                >
                  {icon(SendToBack)}
                </Action>
              </>
            }
          >
            <Action
              {...ghost}
              tip="Depth and collision"
              aria-pressed={e.depth() ? "true" : "false"}
              onClick={() => e.setDepth(e.depth() ? null : "colour")}
            >
              {icon(Layers)}
            </Action>
          </Show>
          <Duplicate />
          <LockIt />
        </div>
        <Show when={e.depth() && p.item.plane === "floor"}>
          <div class="bar-row">
            <Num
              editor={e}
              spec={{
                label: "Depth",
                min: 0,
                max: e.host.dimensions().height,
                step: 1,
                digits: 0,
              }}
              value={change.depth()}
              edit={change.setDepth}
            />
            <Action
              {...ghost}
              tip="One step behind"
              disabled={props.depth.ends(p.item.id).first}
              onClick={() => props.depth.move(p.item.id, -1)}
            >
              {icon(ChevronUp)}
            </Action>
            <Action
              {...ghost}
              tip="One step in front"
              disabled={props.depth.ends(p.item.id).last}
              onClick={() => props.depth.move(p.item.id, 1)}
            >
              {icon(ChevronDown)}
            </Action>
            <i />
            <BoxModes value={change.box()} change={change.setBox} />
          </div>
        </Show>
      </>
    );
  }
  const Box = (p: { item: ObstacleElement }) => {
    const rect = () => obstacleRect(p.item);
    const scene = () => e.host.dimensions();
    return (
      <div class="bar-row">
        <Num
          editor={e}
          spec={{ ...width, min: 2 }}
          value={((rect().x2 - rect().x1) * scene().width) / 100}
          edit={(px) => boxEdit(e, p.item.id, rect(), "width")(px)}
        />
        <Num
          editor={e}
          spec={{ ...height, min: 2 }}
          value={((rect().y2 - rect().y1) * scene().height) / 100}
          edit={(px) => boxEdit(e, p.item.id, rect(), "height")(px)}
        />
        <i />
        <Duplicate />
        <LockIt />
      </div>
    );
  };
  const Encounter = (p: { item: EncounterElement }) => {
    const scene = () => e.host.dimensions();
    return (
      <div class="bar-row">
        <Num
          editor={e}
          spec={{ ...width, min: scene().width / 100, max: scene().width * 0.3 }}
          value={((p.item.trigger.x2 - p.item.trigger.x1) * scene().width) / 100}
          edit={(px) => triggerEdit(e, p.item, "x")(px)}
        />
        <Num
          editor={e}
          spec={{ ...height, min: scene().height / 100, max: scene().height * 0.3 }}
          value={((p.item.trigger.y2 - p.item.trigger.y1) * scene().height) / 100}
          edit={(px) => triggerEdit(e, p.item, "y")(px)}
        />
        <i />
        <LockIt />
      </div>
    );
  };
  return (
    <div
      class="bar"
      role="group"
      aria-label="Object"
      ref={(node) => watch.observe(node)}
      style={place()}
      onPointerEnter={() => e.setHovered(null)}
    >
      <Show
        when={!e.lockedPick().length}
        fallback={
          <Button data-variant="ghost" onClick={e.unlock}>
            {icon(LockOpen)}
            Unlock
          </Button>
        }
      >
        <Show when={l.selected().length > 1}>
          <div class="bar-row">
            <Flyout
              label="Align"
              side="bottom"
              within={props.within}
              trigger={
                <>
                  {icon(AlignStartVertical)}
                  Align
                </>
              }
            >
              <AlignTools editor={e} />
            </Flyout>
            <Duplicate />
            <LockIt />
          </div>
        </Show>
        <Show when={one("asset") as AssetElement | null}>{(item) => <Asset item={item()} />}</Show>
        <Show when={one("obstacle") as ObstacleElement | null}>
          {(item) => <Box item={item()} />}
        </Show>
        <Show when={one("encounter") as EncounterElement | null}>
          {(item) => <Encounter item={item()} />}
        </Show>
      </Show>
    </div>
  );
}
