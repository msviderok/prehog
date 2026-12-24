/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { For, Show, createMemo, createSignal, onCleanup, type ParentProps } from "solid-js";
import type { JSX } from "@solidjs/web";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceBetween,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceBetween,
  ArrowDownToLine,
  ArrowUpToLine,
  Braces,
  Copy,
  Eclipse,
  Eye,
  EyeOff,
  Feather,
  FlipHorizontal2,
  Focus,
  Grid2x2,
  Link,
  LinkOff,
  MoveHorizontal,
  Pencil,
  RotateCcw,
  Scaling,
  StretchHorizontal,
  StretchVertical,
  Trash2,
} from "lucide";
import type {
  AssetElement,
  EncounterElement,
  Layout,
  Perspective,
  Rect,
} from "../../engine-bridge/layout-types";
import { castsShadow } from "../../engine-bridge/asset-shadow";
import type { EditorCamera } from "./camera";
import { Adjustment, NumberField } from "./components/ui/Adjustment";
import { Button } from "./components/ui/Button";
import { Action, Section, Segments, Select, Toggle, icon } from "./components/ui/Controls";
import { EditorInput } from "./components/ui/Field";
import type { LayoutEditor } from "./layout-editor";
import { elementName, titleCase } from "./layout-outline";
import { sideFields, sizeInPlace } from "./logic/in-place";
import { defaultPerspective, type LayoutEdit } from "./logic/layout-edit";
import { arrange, matchSize } from "./logic/selection";

type Spec = {
  label: string;
  min: number;
  max: number;
  step: number;
  reset?: number;
  digits?: number;
  unit?: string;
  prefix?: JSX.Element;
};
type LookField = "opacity" | "brightness" | "blur" | "hue" | "sepia";
/** Stored as a fraction, shown as percent. */
const look = [
  ["opacity", { label: "Opacity", min: 0, max: 100, step: 1, reset: 100, unit: "%" }, 100],
  ["brightness", { label: "Brightness", min: 0, max: 200, step: 1, reset: 100, unit: "%" }, 100],
  ["blur", { label: "Blur", min: 0, max: 8, step: 0.1, reset: 0, unit: "px" }, 1],
  ["hue", { label: "Hue", min: 0, max: 360, step: 1, reset: 0, unit: "°" }, 1],
  ["sepia", { label: "Sepia", min: 0, max: 100, step: 1, reset: 0, unit: "%" }, 100],
] as const satisfies readonly (readonly [LookField, Spec, number])[];
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const ghost = { "data-variant": "ghost", "data-size": "icon-sm" } as const;

function Num(props: {
  editor: LayoutEditor;
  spec: Spec;
  value: number | "";
  placeholder?: string;
  disabled?: boolean;
  clear?: () => void;
  edit: (value: number) => LayoutEdit;
}) {
  const e = props.editor;
  return (
    <NumberField
      {...props.spec}
      value={props.value}
      placeholder={props.placeholder}
      disabled={props.disabled}
      clear={props.clear}
      change={(value) => e.field(props.edit(value), false)}
      commit={(value) => e.field(props.edit(value), true)}
      cancel={() => e.setGesture(null)}
    />
  );
}
function Slide(props: {
  editor: LayoutEditor;
  spec: Spec & { reset: number };
  value: number;
  edit: (value: number) => LayoutEdit;
}) {
  const e = props.editor;
  return (
    <Adjustment
      {...props.spec}
      value={props.value}
      change={(value) => e.field(props.edit(value), false)}
      commit={(value) => e.field(props.edit(value), true)}
      cancel={() => e.setGesture(null)}
    />
  );
}
function Choices<T extends string>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  change: (value: T) => void;
}) {
  return (
    <Segments label={props.label} value={props.value}>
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
  );
}
function Head(
  props: ParentProps<{
    editor: LayoutEditor;
    item?: AssetElement | EncounterElement;
    title?: string;
    picture?: JSX.Element;
    sub: JSX.Element;
  }>,
) {
  const rename = (node: HTMLInputElement) => {
    const item = props.item;
    if (!item || node.value.trim() === elementName(item)) return;
    props.editor.edit({ type: "rename", id: item.id, name: node.value });
  };
  return (
    <div class="ins-head">
      <span class="ins-pic">{props.picture}</span>
      <div class="ins-ttl">
        <Show when={props.item} fallback={<b>{props.title}</b>}>
          {(item) => (
            <EditorInput
              class="ins-name"
              aria-label="Name"
              maxlength={100}
              value={elementName(item())}
              onBlur={(ev) => rename(ev.currentTarget)}
              onKeyDown={(ev) => {
                if (ev.isComposing || (ev.key !== "Enter" && ev.key !== "Escape")) return;
                ev.stopPropagation();
                if (ev.key === "Escape") ev.currentTarget.value = elementName(item());
                ev.currentTarget.blur();
              }}
            />
          )}
        </Show>
        <small>{props.sub}</small>
      </div>
      <div class="ins-acts">{props.children}</div>
    </div>
  );
}
function Common(props: { editor: LayoutEditor; camera: EditorCamera; copy?: boolean }) {
  const e = props.editor;
  return (
    <>
      <Action {...ghost} tip="Fit on screen" hint="F" onClick={() => props.camera.fit(true)}>
        {icon(Focus)}
      </Action>
      <Show when={props.copy}>
        <Action
          {...ghost}
          tip="Duplicate"
          hint="⌘D"
          onClick={() => e.transfer("d", false, props.camera.gutter(), props.camera.foot())}
        >
          {icon(Copy)}
        </Action>
      </Show>
      <Action {...ghost} class="button lo-danger" tip="Delete" hint="⌫" onClick={e.remove}>
        {icon(Trash2)}
      </Action>
    </>
  );
}

function AssetInspector(props: {
  editor: LayoutEditor;
  camera: EditorCamera;
  asset: AssetElement;
}) {
  const e = props.editor;
  const scene = () => e.host.dimensions();
  const natural = () =>
    props.asset.upload ?? e.layers.image(props.asset) ?? { width: 1, height: 1 };
  const src = () => props.asset.upload?.url ?? e.layers.image(props.asset)?.src;
  const floor = () => props.asset.plane === "floor";
  const linked = () => props.asset.sizing !== "stretch";
  const tiled = () => !!props.asset.repeat && props.asset.repeat !== "none";
  const width = () => (props.asset.width ?? natural().width) * props.asset.scale;
  const height = () =>
    (props.asset.height ?? natural().height) * props.asset.scale * (props.asset.stretchY ?? 1);
  const fields = (next: Partial<AssetElement>): LayoutEdit => ({
    type: "asset",
    id: props.asset.id,
    natural: natural(),
    sceneHeight: scene().height,
    fields: next,
  });
  const update = (next: Partial<AssetElement>) => e.edit(fields(next));
  const sized = (next: Parameters<typeof sizeInPlace>[3]) =>
    fields(sizeInPlace(props.asset, natural(), scene(), next));
  const move =
    (axis: "x" | "y") =>
    (px: number): LayoutEdit => ({
      type: "move",
      id: props.asset.id,
      delta: {
        x: 0,
        y: 0,
        [axis]: (px * 100) / scene()[axis === "x" ? "width" : "height"] - props.asset[axis],
      },
    });
  const moved = () => {
    const { rotate = 0, skew = 0, stretchY = 1, flipX = false } = props.asset;
    return !!rotate || !!skew || !near(stretchY, 1) || flipX || !near(props.asset.scale, 1);
  };
  const styled = () =>
    look.some(
      ([key, spec, factor]) =>
        !near((props.asset[key] ?? spec.reset / factor) * factor, spec.reset),
    );
  const backdrop = createMemo(() => e.layers.assets().filter((a) => a.plane === "backdrop"));
  const order = (target?: string) => {
    if (target) e.edit({ type: "order", id: props.asset.id, target });
  };
  const box = () => (props.asset.obstacle?.box === "drawn" ? props.asset.obstacle.rect : null);
  const boxEdit =
    (key: "x" | "y" | "width" | "height") =>
    (px: number): LayoutEdit => {
      const r = box() ?? { x1: 0, x2: 1, y1: 0, y2: 1 };
      const horizontal = key === "x" || key === "width";
      const value = (px * 100) / scene()[horizontal ? "width" : "height"];
      const rect: Rect = {
        ...r,
        ...(key === "x" && { x1: value, x2: value + r.x2 - r.x1 }),
        ...(key === "y" && { y1: value, y2: value + r.y2 - r.y1 }),
        ...(key === "width" && { x2: r.x1 + value }),
        ...(key === "height" && { y2: r.y1 + value }),
      };
      return fields({ obstacle: { ...e.selectedObstacle(), box: "drawn", rect } });
    };
  const far = 1e6;
  return (
    <>
      <Head
        editor={e}
        item={props.asset}
        picture={<Show when={src()}>{(url) => <img src={url()} alt="" draggable="false" />}</Show>}
        sub={props.asset.upload?.credit.image ?? props.asset.asset}
      >
        <Toggle
          tip={props.asset.disabled ? "Off in the game" : "In the game"}
          class="off"
          on={!!props.asset.disabled}
          change={(disabled) => update({ disabled })}
        >
          {props.asset.disabled ? icon(EyeOff) : icon(Eye)}
        </Toggle>
        <Common editor={e} camera={props.camera} copy />
      </Head>
      <Section
        id="ins-transform"
        title="Transform"
        action={
          <>
            <Show when={moved()}>
              <Action
                {...ghost}
                tip="Back to the picture's own size and angle"
                onClick={() =>
                  e.edit(
                    fields({
                      ...sizeInPlace(props.asset, natural(), scene(), { scale: 1, stretchY: 1 }),
                      rotate: 0,
                      skew: 0,
                      flipX: false,
                    }),
                  )
                }
              >
                {icon(RotateCcw)}
              </Action>
            </Show>
            <Toggle
              tip="Repeat the picture"
              on={tiled()}
              change={(on) => update({ repeat: on ? "both" : "none" })}
            >
              {icon(Grid2x2)}
            </Toggle>
            <Toggle tip="Mirror" on={!!props.asset.flipX} change={(flipX) => update({ flipX })}>
              {icon(FlipHorizontal2)}
            </Toggle>
          </>
        }
      >
        <div class="nums">
          <Num
            editor={e}
            spec={{ label: "X", min: -far, max: far, step: 1, digits: 1 }}
            value={(props.asset.x * scene().width) / 100}
            edit={move("x")}
          />
          <i />
          <Num
            editor={e}
            spec={{ label: "Y", min: -far, max: far, step: 1, digits: 1 }}
            value={(props.asset.y * scene().height) / 100}
            edit={move("y")}
          />
          <Num
            editor={e}
            spec={{ label: "W", min: 1, max: far, step: 1, digits: 0 }}
            value={width()}
            edit={(px) => sized(sideFields(props.asset, natural(), "width", px))}
          />
          <Toggle
            tip={linked() ? "Sides keep their ratio" : "Sides change on their own"}
            class="link"
            on={linked()}
            change={(on) => update({ sizing: on ? "scale" : "stretch" })}
          >
            {linked() ? icon(Link) : icon(LinkOff)}
          </Toggle>
          <Num
            editor={e}
            spec={{ label: "H", min: 1, max: far, step: 1, digits: 0 }}
            value={height()}
            edit={(px) => sized(sideFields(props.asset, natural(), "height", px))}
          />
          <Num
            editor={e}
            spec={{ label: "Scale", min: 1, max: 1000, step: 1, digits: 1, reset: 100, unit: "%" }}
            value={props.asset.scale * 100}
            edit={(n) => sized({ scale: n / 100 })}
          />
          <i />
          <Num
            editor={e}
            spec={{ label: "Rotate", min: -180, max: 180, step: 1, digits: 1, reset: 0, unit: "°" }}
            value={props.asset.rotate ?? 0}
            edit={(rotate) => fields({ rotate })}
          />
          <Num
            editor={e}
            spec={{
              label: "Stretch",
              min: 25,
              max: 300,
              step: 1,
              digits: 1,
              reset: 100,
              unit: "%",
            }}
            value={(props.asset.stretchY ?? 1) * 100}
            edit={(n) => sized({ stretchY: n / 100 })}
          />
          <i />
          <Num
            editor={e}
            spec={{ label: "Skew", min: -30, max: 30, step: 0.5, digits: 1, reset: 0, unit: "°" }}
            value={props.asset.skew ?? 0}
            edit={(skew) => fields({ skew })}
          />
        </div>
        <Show when={tiled()}>
          <div class="pair">
            <Choices<"x" | "y" | "both">
              label="Repeat"
              value={props.asset.repeat as "x" | "y" | "both"}
              options={[
                ["x", "Across"],
                ["y", "Down"],
                ["both", "Both"],
              ]}
              change={(repeat) => update({ repeat })}
            />
            <Num
              editor={e}
              spec={{ label: "Tile", min: 0, max: 100, step: 1, digits: 1, unit: "%" }}
              value={props.asset.tile ?? ""}
              placeholder="Own size"
              clear={() => update({ tile: undefined })}
              edit={(tile) => fields({ tile })}
            />
          </div>
        </Show>
        <div class="pair">
          <Choices<AssetElement["plane"]>
            label="Plane"
            value={props.asset.plane}
            options={[
              ["floor", "Floor"],
              ["backdrop", "Backdrop"],
            ]}
            change={(plane) => update({ plane })}
          />
          <Show
            when={floor()}
            fallback={
              <div class="acts">
                <Action
                  tip="Bring to front"
                  disabled={backdrop().at(-1)?.id === props.asset.id}
                  onClick={() => order(backdrop().at(-1)?.id)}
                >
                  {icon(ArrowUpToLine)}
                </Action>
                <Action
                  tip="Send to back"
                  disabled={backdrop()[0]?.id === props.asset.id}
                  onClick={() => order(backdrop()[0]?.id)}
                >
                  {icon(ArrowDownToLine)}
                </Action>
              </div>
            }
          >
            <Num
              editor={e}
              spec={{ label: "Depth", min: 0, max: scene().height, step: 1, digits: 0 }}
              value={
                props.asset.depthY === undefined ? "" : (props.asset.depthY * scene().height) / 100
              }
              placeholder={"Auto " + Math.round((e.host.footY(props.asset) * scene().height) / 100)}
              clear={() => update({ depthY: undefined })}
              edit={(px) => fields({ depthY: (px * 100) / scene().height })}
            />
          </Show>
        </div>
      </Section>
      <Section
        id="ins-look"
        title="Look"
        action={
          <>
            <Show when={styled()}>
              <Action
                {...ghost}
                tip="Reset the look"
                onClick={() =>
                  update({
                    opacity: undefined,
                    brightness: undefined,
                    blur: undefined,
                    hue: undefined,
                    sepia: undefined,
                  })
                }
              >
                {icon(RotateCcw)}
              </Action>
            </Show>
            <Toggle
              tip="Float"
              on={!!props.asset.float}
              change={(on) => update({ float: on || undefined })}
            >
              {icon(Feather)}
            </Toggle>
            <Toggle
              tip="Shadow"
              on={castsShadow(props.asset)}
              change={(enabled) =>
                update({ shadow: { enabled, radius: props.asset.shadow?.radius ?? 1 } })
              }
            >
              {icon(Eclipse)}
            </Toggle>
          </>
        }
      >
        <For each={look}>
          {([key, spec, factor]) => (
            <Slide
              editor={e}
              spec={spec}
              value={(props.asset[key] ?? spec.reset / factor) * factor}
              edit={(value) => fields({ [key]: value / factor })}
            />
          )}
        </For>
        <Show when={castsShadow(props.asset)}>
          <Slide
            editor={e}
            spec={{ label: "Shadow", min: 20, max: 300, step: 5, reset: 100, unit: "%" }}
            value={(props.asset.shadow?.radius ?? 1) * 100}
            edit={(n) => fields({ shadow: { enabled: true, radius: n / 100 } })}
          />
        </Show>
      </Section>
      <Show when={floor()}>
        <Section
          id="ins-collision"
          title="Collision"
          action={
            <>
              <Show when={box()}>
                <Toggle
                  tip={
                    e.selectedObstacle()?.detached
                      ? "Stays put when the picture moves"
                      : "Moves with the picture"
                  }
                  on={!e.selectedObstacle()?.detached}
                  change={(on) => {
                    const obstacle = e.selectedObstacle();
                    if (obstacle) update({ obstacle: { ...obstacle, detached: !on } });
                  }}
                >
                  {e.selectedObstacle()?.detached ? icon(LinkOff) : icon(Link)}
                </Toggle>
              </Show>
              <Toggle
                tip="Draw it on the canvas"
                hint="H"
                on={e.collision()}
                change={e.toggleCollision}
              >
                {icon(Pencil)}
              </Toggle>
            </>
          }
        >
          <Choices<"off" | "sprite" | "drawn">
            label="Collision box"
            value={props.asset.obstacle?.box ?? "off"}
            options={[
              ["off", "Off"],
              ["sprite", "Feet"],
              ["drawn", "Drawn"],
            ]}
            change={(mode) => {
              e.setCollision(false);
              const a = props.asset;
              const foot = e.host.footY(a);
              e.edit({
                type: "obstacle",
                id: a.id,
                mode,
                sprite: e.host.footprint(a.id) ?? { x1: a.x, y1: foot - 1, x2: a.x + 1, y2: foot },
              });
            }}
          />
          <Show when={box()}>
            {(r) => (
              <div class="nums">
                <Num
                  editor={e}
                  spec={{ label: "X", min: -far, max: far, step: 1, digits: 1 }}
                  value={(r().x1 * scene().width) / 100}
                  edit={boxEdit("x")}
                />
                <i />
                <Num
                  editor={e}
                  spec={{ label: "Y", min: -far, max: far, step: 1, digits: 1 }}
                  value={(r().y1 * scene().height) / 100}
                  edit={boxEdit("y")}
                />
                <Num
                  editor={e}
                  spec={{ label: "W", min: 2, max: far, step: 1, digits: 0 }}
                  value={((r().x2 - r().x1) * scene().width) / 100}
                  edit={boxEdit("width")}
                />
                <i />
                <Num
                  editor={e}
                  spec={{ label: "H", min: 2, max: far, step: 1, digits: 0 }}
                  value={((r().y2 - r().y1) * scene().height) / 100}
                  edit={boxEdit("height")}
                />
              </div>
            )}
          </Show>
        </Section>
      </Show>
      <Show when={e.host.registry().behaviours.includes(props.asset.id)}>
        <p class="ins-note" title="This object has its own code in the game">
          {icon(Braces)} {props.asset.id}
        </p>
      </Show>
      <Show when={props.asset.upload?.credit}>
        {(credit) => (
          <p class="ins-note" data-alert={credit().confirmed ? undefined : ""}>
            <span>
              <Show when={!credit().confirmed}>
                <strong>Credit not reviewed. It can't go live yet. </strong>
              </Show>
              {[credit().pack, credit().creator, credit().license].filter(Boolean).join(" · ")}{" "}
              <Show when={credit().source}>
                <a href={credit().source} target="_blank" rel="noopener noreferrer">
                  Source
                </a>
              </Show>
            </span>
          </p>
        )}
      </Show>
    </>
  );
}

function EncounterInspector(props: {
  editor: LayoutEditor;
  camera: EditorCamera;
  item: EncounterElement;
}) {
  const e = props.editor;
  const scene = () => e.host.dimensions();
  const registry = () => e.host.registry().encounters;
  const missing = () => !registry().includes(props.item.encounter);
  const move =
    (axis: "x" | "y") =>
    (px: number): LayoutEdit => ({
      type: "move",
      id: props.item.id,
      delta: {
        x: 0,
        y: 0,
        [axis]: (px * 100) / scene()[axis === "x" ? "width" : "height"] - props.item[axis],
      },
    });
  return (
    <>
      <Head editor={e} item={props.item} picture={<span class="lo-glyph lo-enc" />} sub="Encounter">
        <Common editor={e} camera={props.camera} />
      </Head>
      <Show when={missing()}>
        <p class="ins-note" data-alert="" role="alert">
          No code is registered for “{props.item.encounter}”. Players won't see it. Pick another one
          below, or delete it.
        </p>
      </Show>
      <div class="secin first">
        <label class="wide">
          <span>Code</span>
          <Select
            label="Code"
            value={props.item.encounter}
            items={[...new Set([...registry(), props.item.encounter])]}
            name={(code) => (registry().includes(code) ? code : code + " (missing)")}
            change={(code) => e.edit({ type: "encounter", id: props.item.id, code })}
          />
        </label>
        <div class="nums">
          <Num
            editor={e}
            spec={{ label: "X", min: 0, max: scene().width, step: 1, digits: 1 }}
            value={(props.item.x * scene().width) / 100}
            edit={move("x")}
          />
          <i />
          <Num
            editor={e}
            spec={{ label: "Y", min: 0, max: scene().height, step: 1, digits: 1 }}
            value={(props.item.y * scene().height) / 100}
            edit={move("y")}
          />
          <Num
            editor={e}
            spec={{
              label: "W",
              min: scene().width / 100,
              max: scene().width * 0.3,
              step: 1,
              digits: 0,
            }}
            value={((props.item.trigger.x2 - props.item.trigger.x1) * scene().width) / 100}
            edit={(px) => ({
              type: "trigger",
              id: props.item.id,
              axis: "x",
              span: (px * 100) / scene().width,
            })}
          />
          <i />
          <Num
            editor={e}
            spec={{
              label: "H",
              min: scene().height / 100,
              max: scene().height * 0.3,
              step: 1,
              digits: 0,
            }}
            value={((props.item.trigger.y2 - props.item.trigger.y1) * scene().height) / 100}
            edit={(px) => ({
              type: "trigger",
              id: props.item.id,
              axis: "y",
              span: (px * 100) / scene().height,
            })}
          />
        </div>
        <p class="lo-hint">Starts when the player's feet enter the dashed ring.</p>
      </div>
    </>
  );
}

const mixedFields = [
  ["scale", { label: "Scale", min: 1, max: 1000, step: 1, digits: 1, unit: "%" }, 100, 1],
  ["rotate", { label: "Rotate", min: -180, max: 180, step: 1, digits: 1, unit: "°" }, 1, 0],
  ["stretchY", { label: "Stretch", min: 25, max: 300, step: 1, digits: 1, unit: "%" }, 100, 1],
  ["skew", { label: "Skew", min: -30, max: 30, step: 0.5, digits: 1, unit: "°" }, 1, 0],
  ["opacity", { label: "Opacity", min: 0, max: 100, step: 1, unit: "%" }, 100, 1],
  ["brightness", { label: "Bright", min: 0, max: 200, step: 1, unit: "%" }, 100, 1],
  ["blur", { label: "Blur", min: 0, max: 8, step: 0.1, unit: "px" }, 1, 0],
  ["hue", { label: "Hue", min: 0, max: 360, step: 1, unit: "°" }, 1, 0],
] as const satisfies readonly (readonly [string, Spec, number, number])[];
function MultiInspector(props: { editor: LayoutEditor; camera: EditorCamera }) {
  const e = props.editor;
  const l = e.layers;
  const [gap, setGap] = createSignal(16);
  const scene = () => e.host.dimensions();
  const side = (axis: "x" | "y") => scene()[axis === "x" ? "width" : "height"];
  const align = (axis: "x" | "y", mode: Parameters<typeof arrange>[2]) =>
    e.edit(arrange(l.boxes(), axis, mode, (gap() * 100) / side(axis)));
  const icons = {
    x: [AlignStartVertical, AlignCenterVertical, AlignEndVertical],
    y: [AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal],
  };
  const names = {
    x: ["Align left", "Align centres", "Align right"],
    y: ["Align top", "Align middles", "Align bottom"],
  };
  const same = (values: number[]) => (values.every((v) => near(v, values[0]!)) ? values[0]! : "");
  const batch = (fields: (a: AssetElement) => Partial<AssetElement>): LayoutEdit => ({
    type: "batch",
    edits: l.selected().map((a) => ({
      type: "asset",
      id: a.id,
      natural: a.upload ?? l.image(a),
      sceneHeight: scene().height,
      fields: fields(a),
    })),
  });
  return (
    <>
      <Head
        editor={e}
        title={l.selected().length + " objects"}
        picture={
          <For each={l.selected().slice(0, 4)}>
            {(a) => <img src={a.upload?.url ?? l.image(a)?.src} alt="" draggable="false" />}
          </For>
        }
        sub="Shift + click adds or removes"
      >
        <Common editor={e} camera={props.camera} copy />
      </Head>
      <Section id="ins-arrange" title="Arrange">
        <div class="acts split">
          <For each={["x", "y"] as const}>
            {(axis) => (
              <span>
                <For each={["start", "center", "end"] as const}>
                  {(mode, i) => (
                    <Action tip={names[axis][i()]!} onClick={() => align(axis, mode)}>
                      {icon(icons[axis][i()]!)}
                    </Action>
                  )}
                </For>
              </span>
            )}
          </For>
          <span>
            <Action
              tip="Spread evenly across"
              disabled={l.selected().length < 3}
              onClick={() => align("x", "distribute")}
            >
              {icon(AlignHorizontalSpaceBetween)}
            </Action>
            <Action
              tip="Spread evenly down"
              disabled={l.selected().length < 3}
              onClick={() => align("y", "distribute")}
            >
              {icon(AlignVerticalSpaceBetween)}
            </Action>
          </span>
        </div>
        <div class="pair">
          <NumberField
            label="Gap"
            min={-10000}
            max={10000}
            step={1}
            unit="px"
            value={gap()}
            commit={setGap}
          />
          <div class="acts">
            <Action
              tip={"Put " + gap() + " px between them, left to right"}
              onClick={() => align("x", "space")}
            >
              {icon(MoveHorizontal)}
            </Action>
            <Action
              tip={"Put " + gap() + " px between them, top to bottom"}
              onClick={() => align("y", "space")}
            >
              {icon(AlignVerticalSpaceBetween)}
            </Action>
          </div>
        </div>
        <div class="wide">
          <span>Same as the first</span>
          <div class="acts">
            <Action tip="Same width" onClick={() => e.edit(matchSize(l.boxes(), "width"))}>
              {icon(StretchHorizontal)}
            </Action>
            <Action tip="Same height" onClick={() => e.edit(matchSize(l.boxes(), "height"))}>
              {icon(StretchVertical)}
            </Action>
            <Action tip="Same size" onClick={() => e.edit(matchSize(l.boxes(), "both"))}>
              {icon(Scaling)}
            </Action>
          </div>
        </div>
      </Section>
      <Section id="ins-mixed" title="Transform and look">
        <div class="nums">
          <For each={["x", "y"] as const}>
            {(axis, i) => (
              <>
                <Num
                  editor={e}
                  spec={{ label: axis.toUpperCase(), min: -1e6, max: 1e6, step: 1, digits: 1 }}
                  value={same(l.selected().map((a) => (a[axis] * side(axis)) / 100))}
                  edit={(px) => ({
                    type: "batch",
                    edits: l.selected().map((a) => ({
                      type: "move",
                      id: a.id,
                      delta: { x: 0, y: 0, [axis]: (px * 100) / side(axis) - a[axis] },
                    })),
                  })}
                />
                <Show when={!i()}>
                  <i />
                </Show>
              </>
            )}
          </For>
          <For each={mixedFields}>
            {([key, spec, factor, fallback], i) => (
              <>
                <Num
                  editor={e}
                  spec={spec}
                  value={same(l.selected().map((a) => (a[key] ?? fallback) * factor))}
                  edit={(n) =>
                    batch((a) =>
                      key === "scale" || key === "stretchY"
                        ? sizeInPlace(
                            a,
                            a.upload ?? l.image(a) ?? { width: 1, height: 1 },
                            scene(),
                            {
                              [key]: n / factor,
                            },
                          )
                        : { [key]: n / factor },
                    )
                  }
                />
                <Show when={i() % 2 === 0}>
                  <i />
                </Show>
              </>
            )}
          </For>
        </div>
      </Section>
    </>
  );
}

const edges = [
  ["left", "Left", "width"],
  ["right", "Right", "width"],
  ["top", "Top", "height"],
  ["bottom", "Bottom", "height"],
] as const;
/** What belongs to the scene itself. Shown while nothing is selected. */
function SceneInspector(props: { editor: LayoutEditor; layout: Layout; perspective: Perspective }) {
  const e = props.editor;
  const scene = () => e.host.dimensions();
  const flat = () => props.layout.floor.top === props.layout.floor.bottom;
  const custom = () =>
    (["far", "near"] as const).some(
      (key) => !near(props.perspective[key].scale, defaultPerspective[key].scale),
    );
  onCleanup(() => queueMicrotask(() => e.setWorldHover(null)));
  function Part(p: ParentProps<{ id: "floor" | "spawn" | "perspective" }>) {
    return (
      <div
        class="part"
        data-on={e.selection() === p.id ? "" : undefined}
        onPointerEnter={() => e.setWorldHover(p.id)}
        onPointerLeave={() => e.setWorldHover(null)}
        onFocusIn={() => {
          if (e.selection() !== p.id) e.select(p.id);
        }}
      >
        {p.children}
      </div>
    );
  }
  return (
    <>
      <Head
        editor={e}
        title={titleCase(e.scene())}
        sub={scene().width + " × " + scene().height + " px"}
      />
      <Part id="floor">
        <Section
          id="ins-floor"
          title="Floor"
          action={
            <Toggle
              tip="Walk left and right only"
              on={flat()}
              change={(value) => e.edit({ type: "flat", value })}
            >
              {icon(MoveHorizontal)}
            </Toggle>
          }
        >
          <div class="nums">
            <For each={edges}>
              {([edge, label, side], i) => (
                <>
                  <Num
                    editor={e}
                    spec={{ label, min: 0, max: scene()[side], step: 1, digits: 0 }}
                    value={(props.layout.floor[edge] * scene()[side]) / 100}
                    disabled={flat() && edge === "bottom"}
                    edit={(px) => ({ type: "edge", edge, value: (px * 100) / scene()[side] })}
                  />
                  <Show when={i() % 2 === 0}>
                    <i />
                  </Show>
                </>
              )}
            </For>
          </div>
          <p class="lo-hint">Where the player's feet can go. Collision boxes cut out the rest.</p>
        </Section>
      </Part>
      <Part id="spawn">
        <Section id="ins-spawn" title="Spawn">
          <div class="nums">
            <For each={["x", "y"] as const}>
              {(axis, i) => {
                const side = axis === "x" ? "width" : "height";
                return (
                  <>
                    <Num
                      editor={e}
                      spec={{
                        label: axis.toUpperCase(),
                        min: 0,
                        max: scene()[side],
                        step: 1,
                        digits: 0,
                      }}
                      value={(props.layout.spawn[axis] * scene()[side]) / 100}
                      edit={(px) => ({
                        type: "spawn",
                        point: { ...props.layout.spawn, [axis]: (px * 100) / scene()[side] },
                      })}
                    />
                    <Show when={!i()}>
                      <i />
                    </Show>
                  </>
                );
              }}
            </For>
          </div>
        </Section>
      </Part>
      <Part id="perspective">
        <Section
          id="ins-perspective"
          title="Perspective"
          action={
            <>
              <Show when={custom()}>
                <Action
                  {...ghost}
                  tip="Reset the perspective"
                  onClick={() => e.edit({ type: "reset-perspective" })}
                >
                  {icon(RotateCcw)}
                </Action>
              </Show>
              <span class="badge">All scenes</span>
            </>
          }
        >
          <For each={["far", "near"] as const}>
            {(anchor) => (
              <Slide
                editor={e}
                spec={{
                  label: anchor === "far" ? "Far" : "Near",
                  min: 50,
                  max: 150,
                  step: 1,
                  reset: defaultPerspective[anchor].scale * 100,
                  unit: "%",
                }}
                value={props.perspective[anchor].scale * 100}
                edit={(n) => ({ type: "anchor", anchor, value: n / 100 })}
              />
            )}
          </For>
          <p class="lo-hint">
            {flat()
              ? "This floor is flat, so only Near counts."
              : "Player size at the top and at the bottom of the floor."}
          </p>
        </Section>
      </Part>
    </>
  );
}

/** One panel for whatever is selected. Nothing selected means the scene. */
export function Inspector(props: { editor: LayoutEditor; camera: EditorCamera }) {
  const e = props.editor;
  const asset = () => {
    const item = e.selected();
    return item?.kind === "asset" ? item : null;
  };
  const encounter = () => {
    const item = e.selected();
    return item?.kind === "encounter" ? item : null;
  };
  const world = () => {
    const layout = e.layout();
    const perspective = e.perspective();
    return !e.selected() && layout && perspective ? { layout, perspective } : null;
  };
  return (
    <div class="ins">
      <Show when={e.layers.selected().length > 1}>
        <MultiInspector editor={e} camera={props.camera} />
      </Show>
      <Show when={e.layers.selected().length <= 1 && asset()}>
        {(item) => <AssetInspector editor={e} camera={props.camera} asset={item()} />}
      </Show>
      <Show when={encounter()}>
        {(item) => <EncounterInspector editor={e} camera={props.camera} item={item()} />}
      </Show>
      <Show when={world()}>
        {(data) => (
          <SceneInspector editor={e} layout={data().layout} perspective={data().perspective} />
        )}
      </Show>
    </div>
  );
}
