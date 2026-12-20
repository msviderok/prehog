/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { For, Show, createSignal, onCleanup, type ParentProps } from "solid-js";
import { ChevronDown, Redo2, Trash2, Undo2 } from "lucide";
import type {
  AssetElement,
  EncounterElement,
  FloorEdges,
  Perspective,
  Rect,
} from "../../engine-bridge/layout-types";
import { castsShadow } from "../../engine-bridge/asset-shadow";
import { Checkbox } from "./components/ui/Checkbox";
import { Adjustment, NumericInput } from "./components/ui/Adjustment";

import { Button } from "./components/ui/Button";
import { Action, Section, Segments, Select, icon } from "./components/ui/Controls";
import type { LayoutEditor } from "./layout-editor";
import { AssetBrowser } from "./asset-browser";
import { elementName } from "./layout-outline";

import { defaultPerspective, type LayoutEdit } from "./logic/layout-edit";
import { arrange, matchSize } from "./logic/selection";

type NumberField = readonly [string, number, number, number, number, string?];
type AssetNumber =
  | "x"
  | "y"
  | "scale"
  | "stretchY"
  | "rotate"
  | "skew"
  | "tile"
  | "opacity"
  | "brightness"
  | "blur"
  | "hue"
  | "sepia";
const transform = [
  ["x", ["X", -20, 120, 0.1, 45]],
  ["y", ["Y", -20, 120, 0.1, 40]],
  ["scale", ["Scale", 0.05, 3, 0.01, 1]],
  ["stretchY", ["Stretch Y", 0.25, 3, 0.01, 1]],
  ["rotate", ["Rotate", -180, 180, 1, 0]],
  ["skew", ["Skew", -30, 30, 0.5, 0]],
] as const satisfies readonly (readonly [AssetNumber, NumberField])[];
const look = [
  ["opacity", ["Opacity", 0, 1, 0.01, 1]],
  ["brightness", ["Brightness", 0, 2, 0.01, 1]],
  ["blur", ["Blur", 0, 8, 0.1, 0]],
  ["hue", ["Hue", 0, 360, 1, 0]],
  ["sepia", ["Sepia", 0, 1, 0.01, 0]],
] as const satisfies readonly (readonly [AssetNumber, NumberField])[];

function Hint(props: ParentProps) {
  return <p class="lo-hint">{props.children}</p>;
}
function Field(props: {
  editor: LayoutEditor;
  spec: NumberField;
  value: number;
  edit: (value: number) => LayoutEdit;
}) {
  return (
    <Adjustment
      label={props.spec[0]}
      min={props.spec[1]}
      max={props.spec[2]}
      step={props.spec[3]}
      reset={props.spec[4]}
      unit={props.spec[5]}
      value={props.value}
      change={(value) => props.editor.field(props.edit(value), false)}
      commit={(value) => props.editor.field(props.edit(value), true)}
      cancel={() => props.editor.setGesture(null)}
    />
  );
}

function Choices<T>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  change: (value: T) => void;
}) {
  return (
    <div class="lo-row2">
      <label>{props.label}</label>
      <Segments label={props.label} value={String(props.value)}>
        <For each={props.options}>
          {([value, label]) => (
            <Button
              aria-pressed={value === props.value ? "true" : "false"}
              onClick={() => props.change(value)}
            >
              {label}
            </Button>
          )}
        </For>
      </Segments>
    </div>
  );
}

function Head(props: { editor: LayoutEditor; title?: string; sub: string; deletable?: boolean }) {
  return (
    <div class="lo-ihead">
      <div class="lo-ttl">
        <Show when={props.title}>
          <b>{props.title}</b>
        </Show>
        <small>{props.sub}</small>
      </div>
      <Action
        data-size="icon"
        data-variant="ghost"
        tip="Undo (⌘Z)"
        disabled={!props.editor.target("undo")}
        onClick={() => props.editor.travel("undo")}
      >
        {icon(Undo2)}
      </Action>
      <Action
        data-size="icon"
        data-variant="ghost"
        tip="Redo (⇧⌘Z)"
        disabled={!props.editor.target("redo")}
        onClick={() => props.editor.travel("redo")}
      >
        {icon(Redo2)}
      </Action>
      <Show when={props.deletable}>
        <Action
          data-size="icon"
          data-variant="ghost"
          class="button lo-danger"
          tip="Delete (⌫)"
          onClick={props.editor.remove}
        >
          {icon(Trash2)}
        </Action>
      </Show>
    </div>
  );
}

function MultiInspector(props: { editor: LayoutEditor }) {
  const e = props.editor,
    l = e.layers;
  const [gap, setGap] = createSignal(16);
  const align = (axis: "x" | "y", mode: Parameters<typeof arrange>[2]) =>
    e.edit(
      arrange(
        l.boxes(),
        axis,
        mode,
        (gap() * 100) / (axis === "x" ? e.host.dimensions().width : e.host.dimensions().height),
      ),
    );
  return (
    <>
      <Head editor={e} title={l.selected().length + " assets"} sub="Multiple selection" deletable />
      <Section id="lo-arrange" title="Align">
        <For each={["x", "y"] as const}>
          {(axis) => (
            <div class="lo-arrange">
              <For each={["start", "center", "end"] as const}>
                {(mode, i) => (
                  <Button onClick={() => align(axis, mode)}>
                    {
                      (axis === "x" ? ["Left", "Center", "Right"] : ["Top", "Middle", "Bottom"])[
                        i()
                      ]
                    }
                  </Button>
                )}
              </For>
            </div>
          )}
        </For>
        <div class="lo-row2">
          <label>Distribute</label>
          <div class="lo-arrange">
            <Button disabled={l.selected().length < 3} onClick={() => align("x", "distribute")}>
              Horizontal
            </Button>
            <Button disabled={l.selected().length < 3} onClick={() => align("y", "distribute")}>
              Vertical
            </Button>
          </div>
        </div>
        <div class="lo-row2">
          <NumericInput
            showLabel
            label="Gap (px)"
            min={-Number.MAX_SAFE_INTEGER}
            max={Number.MAX_SAFE_INTEGER}
            value={gap()}
            commit={setGap}
          />
          <div class="lo-arrange" style={{ "grid-column": "2" }}>
            <Button onClick={() => align("x", "space")}>X</Button>
            <Button onClick={() => align("y", "space")}>Y</Button>
          </div>
        </div>
        <Hint>Match first selected asset</Hint>
        <div class="lo-arrange">
          <For each={["width", "height", "both"] as const}>
            {(axis) => (
              <Button onClick={() => e.edit(matchSize(l.boxes(), axis))}>
                {axis === "both" ? "Both" : axis === "width" ? "Width" : "Height"}
              </Button>
            )}
          </For>
        </div>
      </Section>
      <Section id="lo-mixed" title="Transform and look">
        <For each={[...transform, ...look]}>
          {([field, spec]) => {
            const value = () => {
              const values = new Set(l.selected().map((a) => a[field] ?? spec[4]));
              return values.size === 1 ? [...values][0]! : "";
            };
            return (
              <label class="lo-row2">
                <NumericInput
                  showLabel
                  step={spec[3]}
                  label={spec[0]}
                  min={spec[1]}
                  max={spec[2]}
                  value={value()}
                  commit={(n) => {
                    e.edit({
                      type: "batch",
                      edits: l.selected().map((a) =>
                        field === "x" || field === "y"
                          ? {
                              type: "move",
                              id: a.id,
                              delta: { x: 0, y: 0, [field]: n - a[field] },
                            }
                          : {
                              type: "asset",
                              id: a.id,
                              natural: a.upload ?? l.image(a),
                              sceneHeight: e.host.dimensions().height,
                              fields: { [field]: n },
                            },
                      ),
                    });
                  }}
                />
              </label>
            );
          }}
        </For>
      </Section>
    </>
  );
}

function AssetInspector(props: { editor: LayoutEditor; asset: AssetElement }) {
  const e = props.editor;
  const update = (fields: Partial<AssetElement>) =>
    e.edit({ type: "asset", id: props.asset.id, fields });
  function Numeric(p: { field: AssetNumber; spec: NumberField }) {
    return (
      <Field
        editor={e}
        spec={p.spec}
        value={props.asset[p.field] ?? p.spec[4]}
        edit={(value) => {
          if (p.field === "x" || p.field === "y") {
            const delta = value - props.asset[p.field];
            return {
              type: "move",
              id: props.asset.id,
              delta: { x: p.field === "x" ? delta : 0, y: p.field === "y" ? delta : 0 },
            };
          }
          return {
            type: "asset",
            id: props.asset.id,
            natural: props.asset.upload ?? e.layers.image(props.asset),
            sceneHeight: e.host.dimensions().height,
            fields: { [p.field]: value },
          };
        }}
      />
    );
  }
  const boxEdges = [
    ["x1", ["Left", -20, 120, 0.1, 0]],
    ["x2", ["Right", -20, 120, 0.1, 1]],
    ["y1", ["Top", 0, 100, 0.1, 0]],
    ["y2", ["Bottom", 0, 100, 0.1, 1]],
  ] as const satisfies readonly (readonly [keyof Rect, NumberField])[];
  const drawn = () => (props.asset.obstacle?.box === "drawn" ? props.asset.obstacle.rect : null);
  const behaviour = () => e.host.registry().behaviours.includes(props.asset.id);
  return (
    <>
      <Head
        editor={e}
        title={elementName(props.asset)}
        sub={`${props.asset.upload?.credit.image ?? props.asset.asset} · ${props.asset.plane === "floor" ? "Floor plane" : "Backdrop"}`}
        deletable
      />
      <div class="secin">
        <label class="lo-inline">
          <Checkbox
            checked={props.asset.disabled ?? false}
            change={(disabled) => update({ disabled })}
          />
          Disable in game
        </label>
        <Show when={props.asset.plane === "floor"}>
          <label class="lo-row2">
            <NumericInput
              showLabel
              label="Depth Y"
              min={0}
              max={100}
              step={0.1}
              value={props.asset.depthY ?? ""}
              placeholder="Auto"
              clear={() => update({ depthY: undefined })}
              commit={(depthY) => update({ depthY })}
            />
          </label>
        </Show>
      </div>
      <Section id="lo-transform" title="Transform">
        <For each={transform}>{([field, spec]) => <Numeric field={field} spec={spec} />}</For>
      </Section>
      <Section id="lo-look" title="Look">
        <Choices<AssetElement["plane"]>
          label="Plane"
          value={props.asset.plane}
          options={[
            ["floor", "Floor"],
            ["backdrop", "Backdrop"],
          ]}
          change={(plane) => update({ plane })}
        />
        <Choices<boolean>
          label="Mirror"
          value={props.asset.flipX ?? false}
          options={[
            [false, "Off"],
            [true, "On"],
          ]}
          change={(flipX) => update({ flipX })}
        />
        <Choices<"scale" | "stretch" | "tile">
          label="Sizing"
          value={
            props.asset.repeat && props.asset.repeat !== "none"
              ? "tile"
              : (props.asset.sizing ?? "scale")
          }
          options={[
            ["scale", "Scale"],
            ["stretch", "Stretch"],
            ["tile", "Tile"],
          ]}
          change={(mode) =>
            update(
              mode === "tile"
                ? { sizing: "scale", repeat: "both" }
                : { sizing: mode, repeat: "none" },
            )
          }
        />
        <Show when={props.asset.repeat && props.asset.repeat !== "none"}>
          <Choices<NonNullable<AssetElement["repeat"]>>
            label="Repeat"
            value={props.asset.repeat ?? "none"}
            options={[
              ["x", "Across"],
              ["y", "Down"],
              ["both", "Both"],
            ]}
            change={(repeat) => update({ repeat })}
          />
          <Numeric field="tile" spec={["Tile size", 0, 100, 1, 0]} />
          <Hint>Percent of the element's width. 0 keeps the image's own size.</Hint>
        </Show>
        <For each={look}>{([field, spec]) => <Numeric field={field} spec={spec} />}</For>
      </Section>
      <Section id="lo-shadow" title="Shadow">
        <Choices<boolean>
          label="Shadow"
          value={castsShadow(props.asset)}
          options={[
            [false, "Off"],
            [true, "On"],
          ]}
          change={(enabled) =>
            update({
              shadow: { enabled, radius: props.asset.shadow?.radius ?? 1 },
            })
          }
        />
        <Show when={castsShadow(props.asset)}>
          <Field
            editor={e}
            spec={["Radius", 0.2, 3, 0.05, 1]}
            value={props.asset.shadow?.radius ?? 1}
            edit={(radius) => ({
              type: "asset",
              id: props.asset.id,
              fields: { shadow: { enabled: true, radius } },
            })}
          />
        </Show>
        <Choices<boolean>
          label="Float"
          value={props.asset.float ?? false}
          options={[
            [false, "Off"],
            [true, "On"],
          ]}
          change={(float) => update({ float: float || undefined })}
        />
      </Section>
      <Show when={props.asset.plane === "floor"}>
        <Section id="lo-obstacle" title="Obstacle">
          <Button onClick={e.toggleCollision}>
            {e.collision() ? "Done" : "Edit collision"} · H
          </Button>
          <Choices<"off" | "sprite" | "drawn">
            label="Box"
            value={props.asset.obstacle?.box ?? "off"}
            options={[
              ["off", "Off"],
              ["sprite", "Sprite"],
              ["drawn", "Drawn"],
            ]}
            change={(mode) => {
              e.setCollision(false);
              const asset = props.asset;
              const foot = e.host.footY(asset);
              const fallback = { x1: asset.x, y1: foot - 1, x2: asset.x + 1, y2: foot };
              e.edit({
                type: "obstacle",
                id: asset.id,
                mode,
                sprite: e.host.footprint(asset.id) ?? fallback,
              });
            }}
          />
          <Show when={props.asset.obstacle?.box === "sprite"}>
            <Hint>Box from the bottom of the sprite's opaque pixels.</Hint>
          </Show>
          <Show when={drawn()}>
            <Choices<boolean>
              label="Hitbox"
              value={e.selectedObstacle()?.detached ?? false}
              options={[
                [false, "Attached"],
                [true, "Detached"],
              ]}
              change={(detached) => {
                const box = e.selectedObstacle();
                if (box) update({ obstacle: { ...box, detached } });
              }}
            />
            <For each={boxEdges}>
              {([edge, spec]) => (
                <Field
                  editor={e}
                  spec={spec}
                  value={drawn()?.[edge] ?? 0}
                  edit={(value) => ({ type: "box-edge", id: props.asset.id, edge, value })}
                />
              )}
            </For>
          </Show>
        </Section>
      </Show>
      <Show when={props.asset.upload?.credit}>
        {(credit) => (
          <Section id="lo-credit" title="Credit">
            <p class="lo-credit">
              <Show when={!credit().confirmed}>
                <strong>Pending review · Draft only</strong>
                <br />
              </Show>
              {[credit().pack, credit().image, credit().creator].filter(Boolean).join(" · ")}
              {" · "}
              <Show when={credit().licenseLink} fallback={credit().license}>
                {(url) => (
                  <a href={url()} target="_blank" rel="noopener noreferrer">
                    {credit().license}
                  </a>
                )}
              </Show>
              {[
                credit().attribution,
                credit().crop &&
                  `Crop ${credit().crop!.size} × ${credit().crop!.size} at ${credit().crop!.x}, ${credit().crop!.y}`,
              ]
                .filter(Boolean)
                .map((part) => " · " + part)}
              {" · "}
              <Show when={credit().source}>
                <a href={credit().source} target="_blank" rel="noopener noreferrer">
                  {credit().source}
                </a>
              </Show>
            </p>
          </Section>
        )}
      </Show>
      <Show when={behaviour()}>
        <Section id="lo-behaviour" title="Behaviour">
          <div class="lo-code">
            {"{ }"} <span>{props.asset.id}</span>
          </div>
        </Section>
      </Show>
    </>
  );
}

function EncounterInspector(props: { editor: LayoutEditor; item: EncounterElement }) {
  const e = props.editor;
  const registry = () => e.host.registry().encounters;
  const missing = () => !registry().includes(props.item.encounter);
  const setCode = (code: string) => e.edit({ type: "encounter", id: props.item.id, code });
  return (
    <>
      <Head
        editor={e}
        title={elementName(props.item)}
        sub={`Encounter · ${props.item.encounter}`}
        deletable
      />
      <Show when={missing()}>
        <div class="lo-enc-alert">
          <div class="lo-alert" role="alert">
            <span>No code is registered for “{props.item.encounter}”. Players won't see it.</span>
            <div class="lo-inline">
              <Button
                disabled={!registry().length}
                onClick={() => {
                  const first = registry()[0];
                  if (first) setCode(first);
                }}
              >
                Use an existing encounter
              </Button>
              <Button class="button lo-danger" onClick={e.remove}>
                Delete
              </Button>
            </div>
          </div>
        </div>
      </Show>
      <Section id="lo-encounter" title="Encounter">
        <div class="lo-row2">
          <label>Code</label>
          <Select
            label="Code"
            value={props.item.encounter}
            items={[...new Set([...registry(), props.item.encounter])]}
            name={(code) => (registry().includes(code) ? code : `${code} (missing)`)}
            change={setCode}
          />
        </div>
      </Section>
      <Section id="lo-marker" title="Marker">
        <For each={["x", "y"] as const}>
          {(axis) => (
            <Field
              editor={e}
              spec={[axis.toUpperCase(), 0, 100, 0.1, 50]}
              value={props.item[axis]}
              edit={(value) => ({
                type: "move",
                id: props.item.id,
                delta: {
                  x: axis === "x" ? value - props.item.x : 0,
                  y: axis === "y" ? value - props.item.y : 0,
                },
              })}
            />
          )}
        </For>
      </Section>
      <Section id="lo-trigger" title="Trigger area">
        <Field
          editor={e}
          spec={["Width", 1, 30, 0.1, 6]}
          value={props.item.trigger.x2 - props.item.trigger.x1}
          edit={(span) => ({ type: "trigger", id: props.item.id, axis: "x", span })}
        />
        <Field
          editor={e}
          spec={["Height", 1, 30, 0.1, 8]}
          value={props.item.trigger.y2 - props.item.trigger.y1}
          edit={(span) => ({ type: "trigger", id: props.item.id, axis: "y", span })}
        />
        <Hint>Fires when the player's feet enter it.</Hint>
      </Section>
    </>
  );
}

const edges = [
  ["left", "Left", 0],
  ["right", "Right", 100],
  ["top", "Top", 0],
  ["bottom", "Bottom", 100],
] as const;
function EdgesInspector(props: { editor: LayoutEditor; floor: FloorEdges }) {
  const flat = () => props.floor.top === props.floor.bottom;
  return (
    <>
      <Head editor={props.editor} sub="Where the player's feet can go" />
      <div class="secin">
        <For each={edges}>
          {([edge, label, reset]) => (
            <Field
              editor={props.editor}
              spec={[label, 0, 100, 0.1, reset]}
              value={props.floor[edge]}
              edit={(value) => ({ type: "edge", edge, value })}
            />
          )}
        </For>
        <div class="lo-row2">
          <label>Depth</label>
          <label class="lo-inline">
            <Checkbox
              checked={flat()}
              change={(value) => props.editor.edit({ type: "flat", value })}
            />
            Walk on X only
          </label>
        </div>
        <Hint>Obstacles carve out any other shape.</Hint>
      </div>
    </>
  );
}

function PerspectiveInspector(props: { editor: LayoutEditor; perspective: Perspective }) {
  const flat = () => {
    const floor = props.editor.layout()?.floor;
    return floor && floor.top === floor.bottom;
  };
  return (
    <>
      <Head editor={props.editor} sub="Shared by every scene" />
      <For each={["far", "near"] as const}>
        {(anchor) => (
          <div class="secin">
            <Field
              editor={props.editor}
              spec={[
                anchor === "far" ? "Far scale" : "Near scale",
                0.5,
                1.5,
                0.01,
                defaultPerspective[anchor].scale,
                "×",
              ]}
              value={props.perspective[anchor].scale}
              edit={(value) => ({ type: "anchor", anchor, value })}
            />
            <Show when={anchor === "near"}>
              <Hint>
                Far applies at each scene's Floor top, Near at its Floor bottom. Move the Floor
                edges to change where.
              </Hint>
              <Show when={flat()}>
                <Hint>Flat floor: uses the Near scale.</Hint>
              </Show>
              <Button onClick={() => props.editor.edit({ type: "reset-perspective" })}>
                Reset to application values
              </Button>
            </Show>
          </div>
        )}
      </For>
    </>
  );
}

function WorldSection(
  props: ParentProps<{
    editor: LayoutEditor;
    id: keyof LayoutEditor["worldSections"];
    title: string;
  }>,
) {
  const panel = "world-" + props.id;
  const e = props.editor;
  const [open, setOpen] = e.worldSections[props.id];
  const active = () =>
    e.selection() === props.id || (props.id === "encounters" && e.selected()?.kind === "encounter");
  const activate = () => {
    if (!active()) e.select(props.id);
  };
  const toggle = () => {
    if (open()) {
      if (active()) e.select(null);
      setOpen(false);
    } else activate();
  };
  return (
    <div class="sec" data-open={String(open())}>
      <div
        class="sech"
        onPointerEnter={() => props.editor.setWorldHover(props.id)}
        onPointerLeave={() => props.editor.setWorldHover(null)}
      >
        <Button
          class="sect"
          aria-expanded={open() ? "true" : "false"}
          aria-controls={panel}
          onClick={toggle}
        >
          {icon(ChevronDown)}
          {props.title}
        </Button>
      </div>
      <div onPointerDown={activate} onFocusIn={activate} id={panel} hidden={!open()}>
        <Show when={open()}>{props.children}</Show>
      </div>
    </div>
  );
}

export function Inspector(props: { editor: LayoutEditor }) {
  const e = props.editor;
  onCleanup(() => queueMicrotask(() => e.setWorldHover(null)));
  const asset = () => {
    const item = e.selected();
    return item?.kind === "asset" ? item : null;
  };
  const encounter = () => {
    const item = e.selected();
    return item?.kind === "encounter" ? item : null;
  };
  return (
    <div class="lo-inspector">
      <div class="lo-tabs">
        <For each={["Design", "World"]}>
          {(tab) => (
            <Button
              class="button lo-btn"
              aria-pressed={e.tab() === tab ? "true" : "false"}
              onClick={() => {
                if (e.tab() !== tab) {
                  e.select(null);
                  e.setTab(tab);
                }
              }}
            >
              {tab}
            </Button>
          )}
        </For>
      </div>
      <div class="rscroll">
        <Show when={e.tab() === "World"}>
          <div class="secin">
            <strong>
              {e.scene()} · {e.host.dimensions().width} × {e.host.dimensions().height}
            </strong>
            <Hint>
              Background ·{" "}
              {e
                .layout()
                ?.elements.filter((a) => e.host.locked().includes(a.id))
                .map(elementName)
                .join(", ") || "Scene backdrop"}
            </Hint>
          </div>
          <WorldSection editor={e} id="floor" title="Floor edges">
            <Show when={e.layout()?.floor}>
              {(floor) => <EdgesInspector editor={e} floor={floor()} />}
            </Show>
          </WorldSection>
          <WorldSection editor={e} id="spawn" title="Spawn · Player hitboxes">
            <Show when={e.layout()?.spawn}>
              {(spawn) => (
                <>
                  <Head editor={e} sub="Where players appear when they enter" />
                  <div class="secin">
                    <For each={["x", "y"] as const}>
                      {(axis) => (
                        <Field
                          editor={e}
                          spec={[axis.toUpperCase(), 0, 100, 0.1, 50]}
                          value={spawn()[axis]}
                          edit={(value) => ({
                            type: "spawn",
                            point: { ...spawn(), [axis]: value },
                          })}
                        />
                      )}
                    </For>
                    <Hint>
                      Players are moved inside the Floor edges if this point is outside them.
                    </Hint>
                  </div>
                </>
              )}
            </Show>
          </WorldSection>
          <WorldSection editor={e} id="perspective" title="Perspective · Global">
            <Show when={e.perspective()}>
              {(perspective) => <PerspectiveInspector editor={e} perspective={perspective()} />}
            </Show>
          </WorldSection>
          <WorldSection editor={e} id="encounters" title="Encounters">
            <div class="secin world-encounters">
              <Select
                label="Encounters"
                items={e
                  .elements()
                  .filter((a) => a.kind === "encounter" && e.layers.eligible(a.id))
                  .map((a) => a.id)}
                value={encounter()?.id ?? ""}
                name={(id) => {
                  const a = e.elements().find((item) => item.id === id);
                  return a ? elementName(a) : "Encounters";
                }}
                change={e.select}
              />
            </div>
            <Show when={encounter()}>
              {(item) => <EncounterInspector editor={e} item={item()} />}
            </Show>
          </WorldSection>
        </Show>
        <Show when={e.tab() === "Design" && e.layers.selected().length > 1}>
          <MultiInspector editor={e} />
        </Show>
        <Show when={e.tab() === "Design" && e.layers.selected().length <= 1}>
          <Show
            when={asset()}
            fallback={<Head editor={e} sub="Select an asset in the scene or Layers" />}
          >
            {(item) => <AssetInspector editor={e} asset={item()} />}
          </Show>
        </Show>
      </div>
      <AssetBrowser editor={e} />
    </div>
  );
}

export function AdjustmentExample() {
  const [value, set] = createSignal(1);
  return (
    <Section id="lo-component-adjustment" title="Adjustment">
      <Adjustment
        label="Scale"
        min={0.05}
        max={3}
        step={0.01}
        unit="×"
        reset={1}
        value={value()}
        change={set}
        commit={set}
      />
    </Section>
  );
}
