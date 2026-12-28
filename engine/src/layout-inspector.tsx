/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { For, Show, createMemo, createSignal, onCleanup, type ParentProps } from "solid-js";
import type { JSX } from "@solidjs/web";
import {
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
  X,
} from "lucide";
import type {
  AssetElement,
  EncounterElement,
  Layout,
  ObstacleElement,
  Perspective,
  Rect,
} from "../../engine-bridge/layout-types";
import { obstacleRect } from "../../engine-bridge/layout-types";
import { castsShadow } from "../../engine-bridge/asset-shadow";
import type { EditorCamera } from "./camera";
import { Adjustment, NumberField } from "./components/ui/Adjustment";
import { Button } from "./components/ui/Button";
import { Action, Segments, Select, Toggle, icon } from "./components/ui/Controls";
import { EditorInput } from "./components/ui/Field";
import { Parts, type Part } from "./components/ui/Tabs";
import { assetEdits, boxEdit, triggerEdit, type BoxMode } from "./asset-edits";
import type { LayoutEditor } from "./layout-editor";
import { elementName } from "./scenery";
import { sizeInPlace } from "./logic/in-place";
import { defaultPerspective, type LayoutEdit } from "./logic/layout-edit";
import { arrange, matchSize } from "./logic/selection";
import { AlignTools } from "./align-tools";

/** Which part of the panel is open, and how to leave it. */
export type PanelProps = {
  editor: LayoutEditor;
  tab: string | undefined;
  setTab: (id: string) => void;
};
type ObjectProps = PanelProps & { camera: EditorCamera; close: () => void };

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

export function Num(props: {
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
export function Choices<T extends string>(props: {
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
    item?: Layout["elements"][number];
    title?: string;
    picture?: JSX.Element;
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
      </div>
      <div class="ins-acts">{props.children}</div>
    </div>
  );
}
function Common(props: {
  editor: LayoutEditor;
  camera: EditorCamera;
  close: () => void;
  copy?: boolean;
}) {
  const e = props.editor;
  return (
    <>
      <Action {...ghost} tip="Fit on screen" hint="F" onClick={() => props.camera.fit(true)}>
        {icon(Focus)}
      </Action>
      <Show when={props.copy}>
        <Action {...ghost} tip="Duplicate" hint="⌘D" onClick={() => e.transfer("d")}>
          {icon(Copy)}
        </Action>
      </Show>
      <Action {...ghost} class="button lo-danger" tip="Delete" hint="⌫" onClick={e.remove}>
        {icon(Trash2)}
      </Action>
      <Action {...ghost} tip="Close" hint="]" onClick={() => props.close()}>
        {icon(X)}
      </Action>
    </>
  );
}

const far = 1e6;
/** Where a collision box is, in scene pixels. */
function BoxFields(props: { editor: LayoutEditor; id: string; rect: Rect }) {
  const e = props.editor;
  const scene = () => e.host.dimensions();
  const edit = (key: Parameters<typeof boxEdit>[3]) => (px: number) =>
    boxEdit(e, props.id, props.rect, key)(px);
  return (
    <div class="nums">
      <Num
        editor={e}
        spec={{ label: "X", min: -far, max: far, step: 1, digits: 1 }}
        value={(props.rect.x1 * scene().width) / 100}
        edit={edit("x")}
      />
      <i />
      <Num
        editor={e}
        spec={{ label: "Y", min: -far, max: far, step: 1, digits: 1 }}
        value={(props.rect.y1 * scene().height) / 100}
        edit={edit("y")}
      />
      <Num
        editor={e}
        spec={{ label: "W", min: 2, max: far, step: 1, digits: 0 }}
        value={((props.rect.x2 - props.rect.x1) * scene().width) / 100}
        edit={edit("width")}
      />
      <i />
      <Num
        editor={e}
        spec={{ label: "H", min: 2, max: far, step: 1, digits: 0 }}
        value={((props.rect.y2 - props.rect.y1) * scene().height) / 100}
        edit={edit("height")}
      />
    </div>
  );
}

export function BoxModes(props: { value: BoxMode; change: (mode: BoxMode) => void }) {
  return (
    <Choices<BoxMode>
      label="Collision box"
      value={props.value}
      options={[
        ["off", "Off"],
        ["sprite", "Feet"],
        ["drawn", "Drawn"],
      ]}
      change={props.change}
    />
  );
}

function AssetInspector(props: ObjectProps & { asset: AssetElement }) {
  const e = props.editor;
  const scene = () => e.host.dimensions();
  const change = assetEdits(e, () => props.asset);
  const { fields, sized } = change;
  const src = () => props.asset.upload?.url ?? e.layers.image(props.asset)?.src;
  const floor = createMemo(() => props.asset.plane === "floor");
  const linked = () => props.asset.sizing !== "stretch";
  const tiled = () => !!props.asset.repeat && props.asset.repeat !== "none";
  const update = (next: Partial<AssetElement>) => e.edit(fields(next));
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
  // Settings that are being changed stay in place, so this depends on nothing else about the object.
  const parts = createMemo((): Part[] => [
    {
      id: "transform",
      name: "Transform",
      actions: () => (
        <>
          <Show when={moved()}>
            <Action
              {...ghost}
              tip="Back to the picture's own size and angle"
              onClick={() =>
                e.edit(
                  fields({
                    ...sizeInPlace(props.asset, change.natural(), scene(), {
                      scale: 1,
                      stretchY: 1,
                    }),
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
      ),
      body: () => (
        <div class="secin">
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
              value={change.width()}
              edit={change.side("width")}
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
              value={change.height()}
              edit={change.side("height")}
            />
            <Num
              editor={e}
              spec={{
                label: "Scale",
                min: 1,
                max: 1000,
                step: 1,
                digits: 1,
                reset: 100,
                unit: "%",
              }}
              value={props.asset.scale * 100}
              edit={(n) => sized({ scale: n / 100 })}
            />
            <i />
            <Num
              editor={e}
              spec={{
                label: "Rotate",
                min: -180,
                max: 180,
                step: 1,
                digits: 1,
                reset: 0,
                unit: "°",
              }}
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
                  props.asset.depthY === undefined
                    ? ""
                    : (props.asset.depthY * scene().height) / 100
                }
                placeholder={
                  "Auto " + Math.round((e.host.footY(props.asset) * scene().height) / 100)
                }
                clear={() => update({ depthY: undefined })}
                edit={change.setDepth}
              />
            </Show>
          </div>
        </div>
      ),
    },
    {
      id: "look",
      name: "Look",
      actions: () => (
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
      ),
      body: () => (
        <div class="secin">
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
        </div>
      ),
    },
    ...(floor()
      ? [
          {
            id: "collision",
            name: "Collision",
            actions: () => (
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
            ),
            body: () => (
              <div class="secin">
                <BoxModes value={change.box()} change={change.setBox} />
                <Show when={box()}>
                  {(r) => <BoxFields editor={e} id={props.asset.id} rect={r()} />}
                </Show>
              </div>
            ),
          },
        ]
      : []),
  ]);
  return (
    <>
      <Head
        editor={e}
        item={props.asset}
        picture={<Show when={src()}>{(url) => <img src={url()} alt="" draggable="false" />}</Show>}
      >
        <Toggle
          tip={props.asset.disabled ? "Off in the game" : "In the game"}
          class="off"
          on={!!props.asset.disabled}
          change={(disabled) => update({ disabled })}
        >
          {props.asset.disabled ? icon(EyeOff) : icon(Eye)}
        </Toggle>
        <Common editor={e} camera={props.camera} close={props.close} copy />
      </Head>
      <Parts label="Object" parts={parts()} value={props.tab} change={props.setTab} />
      <Show when={e.host.registry().behaviours.includes(props.asset.id)}>
        <p class="ins-note" title="This object has its own code in the game">
          {icon(Braces)} {props.asset.id}
        </p>
      </Show>
      <Show when={props.asset.upload?.credit}>
        {(credit) => (
          <p class="ins-note">
            <span>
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

function EncounterInspector(props: ObjectProps & { item: EncounterElement }) {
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
      <Head editor={e} item={props.item} picture={<span class="lo-glyph lo-enc" />}>
        <Common editor={e} camera={props.camera} close={props.close} />
      </Head>
      <Show when={missing()}>
        <p class="ins-note" data-alert="" role="alert">
          Nothing in the game is called “{props.item.encounter}”.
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
            edit={(px) => triggerEdit(e, props.item, "x")(px)}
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
            edit={(px) => triggerEdit(e, props.item, "y")(px)}
          />
        </div>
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
function MultiInspector(props: ObjectProps) {
  const e = props.editor;
  const l = e.layers;
  const [gap, setGap] = createSignal(16);
  const scene = () => e.host.dimensions();
  const side = (axis: "x" | "y") => scene()[axis === "x" ? "width" : "height"];
  const align = (axis: "x" | "y", mode: Parameters<typeof arrange>[2]) =>
    e.edit(arrange(l.boxes(), axis, mode, (gap() * 100) / side(axis)));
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
  const parts: Part[] = [
    {
      id: "arrange",
      name: "Arrange",
      body: () => (
        <div class="secin">
          <AlignTools editor={e} />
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
        </div>
      ),
    },
    {
      id: "mixed",
      name: "Transform",
      body: () => (
        <div class="secin">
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
        </div>
      ),
    },
  ];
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
      >
        <Common editor={e} camera={props.camera} close={props.close} copy />
      </Head>
      <Parts label="Objects" parts={parts} value={props.tab} change={props.setTab} />
    </>
  );
}

const edges = [
  ["left", "Left", "width"],
  ["right", "Right", "width"],
  ["top", "Top", "height"],
  ["bottom", "Bottom", "height"],
] as const;
type WorldId = "floor" | "spawn" | "perspective";
/** Shows on the canvas what it changes. */
function World(props: ParentProps<{ editor: LayoutEditor; id: WorldId }>) {
  const e = props.editor;
  onCleanup(() => queueMicrotask(() => e.setWorldHover(null)));
  return (
    <div
      class="part secin"
      data-on={e.selection() === props.id ? "" : undefined}
      onPointerEnter={() => e.setWorldHover(props.id)}
      onPointerLeave={() => e.setWorldHover(null)}
      onFocusIn={() => {
        if (e.selection() !== props.id) e.select(props.id);
      }}
    >
      {props.children}
    </div>
  );
}
/** What belongs to the scene itself. */
export function floorPart(e: LayoutEditor): Part {
  const scene = () => e.host.dimensions();
  const flat = () => {
    const floor = e.layout()?.floor;
    return !!floor && floor.top === floor.bottom;
  };
  return {
    id: "floor",
    name: "Floor",
    actions: () => (
      <Toggle
        tip="Walk left and right only"
        on={flat()}
        change={(value) => e.edit({ type: "flat", value })}
      >
        {icon(MoveHorizontal)}
      </Toggle>
    ),
    body: () => (
      <Show when={e.layout()}>
        {(layout) => (
          <>
            <World editor={e} id="floor">
              <div class="nums">
                <For each={edges}>
                  {([edge, label, side], i) => (
                    <>
                      <Num
                        editor={e}
                        spec={{ label, min: 0, max: scene()[side], step: 1, digits: 0 }}
                        value={(layout().floor[edge] * scene()[side]) / 100}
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
            </World>
            <World editor={e} id="spawn">
              <div class="nums">
                <For each={["x", "y"] as const}>
                  {(axis, i) => {
                    const side = axis === "x" ? "width" : "height";
                    return (
                      <>
                        <Num
                          editor={e}
                          spec={{
                            label: "Spawn " + axis.toUpperCase(),
                            min: 0,
                            max: scene()[side],
                            step: 1,
                            digits: 0,
                          }}
                          value={(layout().spawn[axis] * scene()[side]) / 100}
                          edit={(px) => ({
                            type: "spawn",
                            point: { ...layout().spawn, [axis]: (px * 100) / scene()[side] },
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
            </World>
          </>
        )}
      </Show>
    ),
  };
}
export function perspectivePart(e: LayoutEditor): Part {
  const custom = () => {
    const now = e.perspective();
    return (
      !!now &&
      (["far", "near"] as const).some((key) => !near(now[key].scale, defaultPerspective[key].scale))
    );
  };
  return {
    id: "perspective",
    name: "Perspective",
    actions: () => (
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
    ),
    body: () => (
      <Show when={e.perspective()}>
        {(perspective) => (
          <World editor={e} id="perspective">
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
                  value={perspective()[anchor].scale * 100}
                  edit={(n) => ({ type: "anchor", anchor, value: n / 100 })}
                />
              )}
            </For>
          </World>
        )}
      </Show>
    ),
  };
}

/** Whatever is selected. */
export function ObjectInspector(props: ObjectProps) {
  const e = props.editor;
  const one = () => (e.layers.selected().length > 1 ? undefined : e.selected());
  const asset = () => {
    const item = one();
    return item?.kind === "asset" ? item : null;
  };
  const encounter = () => {
    const item = one();
    return item?.kind === "encounter" ? item : null;
  };
  const obstacle = (): ObstacleElement | null => {
    const item = one();
    return item?.kind === "obstacle" ? item : null;
  };
  return (
    <>
      <Show when={obstacle()}>
        {(item) => (
          <>
            <Head editor={e} item={item()} picture={<span class="lo-glyph lo-obst" />}>
              <Common editor={e} camera={props.camera} close={props.close} copy />
            </Head>
            <div class="secin first">
              <BoxFields editor={e} id={item().id} rect={obstacleRect(item())} />
            </div>
          </>
        )}
      </Show>
      <Show when={e.layers.selected().length > 1}>
        <MultiInspector {...props} />
      </Show>
      <Show when={asset()}>{(item) => <AssetInspector {...props} asset={item()} />}</Show>
      <Show when={encounter()}>{(item) => <EncounterInspector {...props} item={item()} />}</Show>
    </>
  );
}
