/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createSignal, For, Show, onCleanup } from "solid-js";
import { render } from "@solidjs/web";
import {
  AudioLines,
  Eye,
  Footprints,
  Gamepad2,
  Hand,
  LayoutGrid,
  Magnet,
  Map as MapIcon,
  Monitor,
  Pause,
  Play,
  SlidersHorizontal,
  Smartphone,
  SquarePlus,
  Tablet,
  Volume2,
  X,
  type IconNode,
} from "lucide";
import type { EngineHost, Tool } from "./host";
import { SfxPacks } from "./components/SfxPacks";
import { createCamera } from "./camera";
import { Components } from "./components/Components";
import { Kbd, Divider } from "./components/ui/Text";
import { Action, Check, Layer, Toggle, icon } from "./components/ui/Controls";
import { Button } from "./components/ui/Button";
import { Flyout } from "./components/ui/Flyout";
import { RailHandle } from "./components/ui/RailHandle";
import { Parts, type Part } from "./components/ui/Tabs";
import { CreditQuestion } from "./credit-question";
import { createLayoutEditor } from "./layout-editor";
import { ObjectInspector } from "./layout-inspector";
import { Overlays } from "./layout-overlays";
import { fitFrame, readView, saveView, type View } from "./logic/frame";
import { engineKey, resolveKey } from "./logic/keymap";
import { readRail, type RailState } from "./logic/rails";
import { escapeStep } from "./logic/shortcuts";
import {
  railKey,
  readPreference,
  readTabs,
  remember,
  restoreSelection,
  createScrolls,
} from "./logic/workspace";
import { SnapOptions } from "./placement";
import { scenePart } from "./scene-panel";
import { createKit } from "./sfx-composer";
import { ShortcutHelp } from "./shortcut-help";
import css from "./styles/editor.css?inline";

const views = [
  { id: "fit", name: "Board", svg: LayoutGrid },
  { id: "desktop", name: "Desktop", svg: Monitor },
  { id: "tablet", name: "Tablet", svg: Tablet },
  { id: "phone", name: "Phone", svg: Smartphone },
] as const;
const overlays = [
  ["Obstacles", "Collision boxes", "lo-obst"],
  ["Triggers", "Encounters", "lo-enc"],
  ["Floor", "Floor and spawn", "lo-world"],
  ["Perspective", "Perspective", "lo-depth"],
] as const;
const places = [
  { id: "scene", name: "Scene", svg: MapIcon },
  { id: "sound", name: "Sound", svg: AudioLines },
  { id: "feel", name: "Feel", svg: SlidersHorizontal },
  { id: "player", name: "Player", svg: Gamepad2 },
] as const satisfies readonly { id: string; name: string; svg: IconNode }[];
type Place = (typeof places)[number]["id"];
/** What the game brings itself. Players can only change how it feels to touch. */
const tools = {
  feel: [
    ["touch", "Touch"],
    ["void", "Void"],
    ["float", "Float"],
    ["film", "Film"],
  ],
  player: [
    ["go", "Go to"],
    ["outfit", "Outfit"],
    ["fixes", "Fixes"],
  ],
} as const satisfies Record<string, readonly (readonly [Tool, string])[]>;
const isTool = (id: string | undefined): id is Tool =>
  id === "mix" || Object.values(tools).some((parts) => parts.some(([tool]) => tool === id));
/** The strip of icons at the edge of the window, in px. */
const strip = { labels: 66, icons: 44 } as const;
const arrows: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const popups = ":is(.ctx, .fader-box):popover-open";
/** Options that a click has opened. They leave the keys alone. */
const pinned = ".fly[data-pinned]";
const fields =
  "input:not([type=range],[type=checkbox]),textarea,select,[role=combobox],[role=textbox]";
/** They have the arrow keys, and nothing else. */
const steppers = "input[type=range],[role=slider],[role=separator],[role=tab]";

/** What was selected when the engine was put away, and whether its settings were open. A reload forgets it. */
let left: { scene: string; ids: string[]; object: boolean } | undefined;

export function mount(
  host: HTMLElement,
  engine: EngineHost,
  options: { readonly playground: boolean },
) {
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = css.replaceAll(":root", ":host");
  const fonts = document.createElement("style");
  fonts.dataset.prehogEngineFonts = "";
  fonts.textContent = [...css.matchAll(/@font-face\s*{[^}]*}/g)].map((m) => m[0]).join("\n");
  document.head.append(fonts);
  const root = document.createElement("div"),
    layer = document.createElement("div");
  root.className = "ed";
  layer.className = "layer";
  shadow.append(style, root, layer);
  /** What has to end first. It writes, and that is not allowed while everything is cleaned up. */
  let release: (() => void) | undefined;
  const dispose = render(
    () => (
      <Layer value={layer}>
        <Shell />
      </Layer>
    ),
    root,
  );
  return () => {
    release?.();
    dispose();
    fonts.remove();
    shadow.replaceChildren();
  };

  function Shell() {
    const editor = options.playground ? undefined : createLayoutEditor(engine);
    const [paused, setPaused] = createSignal(false);
    const [view, setView] = createSignal<View>(readView());
    const [phoneOut, setPhoneOut] = createSignal(false);
    const [rail, setRail] = createSignal(readRail(localStorage.getItem(railKey)));
    const [snapping, setSnapping] = createSignal(false);
    const dev = engine.backend.dev;
    const [labels, setLabels] = editor?.setting<boolean>("labels", true) ?? [() => true, () => {}];
    const [hitboxes, setHitboxes] = createSignal(false);
    const [readouts, setReadouts] = createSignal(false);
    /** Whether the settings of the selection are open, over that panel. */
    const [object, setObject] = createSignal(false);
    const [tabs, setTabs] = createSignal<Record<string, string>>(readTabs());
    const last = places.find(({ id }) => id === readPreference("panel"))?.id ?? "scene";
    const [lastPlace, setLastPlace] = createSignal<Place>(last);
    /** The panel that is open. The engine comes back the way it was put away. */
    const [place, setPlace] = createSignal<Place | null>(
      readPreference("open") === true ? last : null,
    );
    const picked = () => !!editor?.selected();
    const shown = () => (object() && picked() ? ("object" as const) : place());
    const beside = () => (editor ? strip[labels() ? "labels" : "icons"] : 0);
    const isOpen = () => !editor || !!shown();
    const setTab = (panel: string) => (id: string) => {
      const next = { ...tabs(), [panel]: id };
      setTabs(next);
      remember("tabs", next);
    };
    function openPlace(next: Place | null) {
      setObject(false);
      setPlace(next);
      remember("open", !!next);
      if (next) {
        setLastPlace(next);
        remember("panel", next);
      }
    }
    function openObject() {
      setObject(true);
      queueMicrotask(() => {
        const id = editor?.selection();
        // The panel can be over it now.
        if (id) requestAnimationFrame(() => camera?.reveal(id));
      });
    }
    const closePanel = () => openPlace(null);
    const camera =
      editor &&
      createCamera(engine, editor, root, () => {
        if (!paused()) engine.jump();
      });
    release = () => {
      const selection = editor?.selection();
      if (editor && selection) {
        const ids = editor.layers.ids();
        left = {
          scene: editor.scene(),
          ids: ids.length ? [...ids] : [selection],
          object: object(),
        };
      }
      shadow.dispatchEvent(new Event("cancelgesture", { cancelable: true }));
      editor?.placement.cancel();
      editor?.interaction.cancel();
      camera?.dispose();
    };
    const listen = new AbortController();
    const { signal } = listen;
    onCleanup(() => listen.abort());
    let help: HTMLDialogElement | undefined;

    const preview = () => view() !== "fit";
    let opened = false;
    function layout() {
      if (signal.aborted) return;
      if (!opened) {
        const seen = engine.view();
        // Until the board is there the game keeps its own camera, so nothing jumps.
        if (seen && !engine.scenes().length) return void requestAnimationFrame(layout);
        if (seen?.width) camera?.open(seen);
        opened = true;
      }
      root.style.setProperty("--rw", rail().width + "px");
      const right = beside() + (isOpen() ? rail().width : 0);
      const available = { width: innerWidth - right - 24, height: innerHeight - 24 };
      engine.layout({
        insets: { top: 0, right, bottom: 0, left: 0 },
        preview: preview() ? fitFrame(view(), available) : null,
      });
      camera?.layout(!preview());
    }
    const relayout = () => queueMicrotask(layout);
    createEffect(
      () => [isOpen(), beside()],
      () => layout(),
    );
    createEffect(
      () => editor?.selected()?.id,
      (id) => {
        if (!id) setObject(false);
      },
    );
    let before = left;
    left = undefined;
    createEffect(
      () => (editor?.layout() ? editor.scene() : undefined),
      (scene) => {
        if (!editor || !scene || !before) return;
        const { ids, object, scene: was } = before;
        before = undefined;
        if (was !== scene || editor.selection()) return;
        const back = restoreSelection(ids, editor.layout()!.elements, editor.layers.eligible);
        if (!back.selection) return;
        editor.select(back.selection, back.ids);
        if (object) setObject(true);
      },
    );
    function resizeRail(next: RailState, snap?: boolean) {
      setSnapping(!!snap);
      if (!next.open) closePanel();
      const size = { ...next, open: true };
      setRail(size);
      if (snap === undefined) localStorage.setItem(railKey, JSON.stringify(size));
      relayout();
    }
    function show(next: View) {
      editor?.placement.cancel();
      editor?.interaction.cancel();
      setView(next);
      saveView(next);
      relayout();
    }
    function pause(on: boolean) {
      setPaused(on);
      engine.freeze(on);
    }
    function resetWorkspace() {
      editor?.resetWorkspace();
      camera?.resetWorkspace();
      setRail(readRail(null));
      setTabs({});
      setHitboxes(false);
      setReadouts(false);
      closePanel();
      setView("fit");
      saveView("fit");
      relayout();
    }

    /** What has the focus in the engine. The debug tools are the game's elements, so the shadow root misses them. */
    function focused() {
      if (shadow.activeElement) return shadow.activeElement;
      const { activeElement } = document;
      return activeElement !== host && host.contains(activeElement) ? activeElement : null;
    }
    const open = () => help?.open || !!root.querySelector("dialog[open]");
    const popup = () => root.querySelector(popups) ?? layer.querySelector(".menu:not([hidden])");
    function ours(event: KeyboardEvent) {
      if (!editor || !camera) return true;
      const inField = event
        .composedPath()
        .some((node) => node instanceof Element && node.matches(fields));
      const active = focused();
      if (inField || active?.closest(fields) || open() || popup()) return true;
      if (active?.closest(steppers) && /^(Arrow|Home|End|Page|Escape)/.test(event.key)) return true;
      // A question of the game that is being answered.
      if (!active && document.activeElement?.closest(fields)) return false;
      return engineKey(event, {
        dialog: engine.asking() === "dialog",
        preview: preview(),
        walking: camera.walking(),
        movable: !!editor.selected() || editor.selection() === "spawn",
        leavable:
          !!editor.gesture() ||
          !!editor.selection() ||
          editor.lockedPick().length > 0 ||
          !!editor.depth() ||
          !!root.querySelector(pinned) ||
          editor.drawing() ||
          !!editor.placement.busy() ||
          camera.busy() ||
          phoneOut(),
      });
    }
    engine.keys((event) => !ours(event));

    function escape(field: HTMLElement | null) {
      escapeStep({
        cancel: () =>
          !shadow.dispatchEvent(new Event("cancelgesture", { cancelable: true })) ||
          !!editor?.placement.cancel() ||
          !!editor?.interaction.cancel() ||
          !!camera?.cancel(),
        dismiss: () => {
          const popped = root.querySelector(popups) ?? root.querySelector(pinned);
          if (popped) popped.dispatchEvent(new Event("dismiss"));
          else if (field) field.blur();
          else if (phoneOut()) engine.phone(false);
          else return false;
          return true;
        },
        leaveMode: () => {
          if (editor?.drawing()) {
            editor.setDrawing(false);
            return true;
          }
          if (editor?.collision()) editor.setCollision(false);
          else if (editor?.depth()) editor.setDepth(null);
          else return false;
          return true;
        },
        deselect: () => {
          if (!editor?.selection() && !editor?.lockedPick().length) return false;
          editor.select(null);
          return true;
        },
      });
    }
    /** One pixel, or one step of the grid. */
    function nudge(arrow: string, far: boolean) {
      const direction = arrows[arrow];
      if (!editor || !direction) return false;
      const scene = engine.host.dimensions();
      const step = far ? editor.placement.options().step : 1;
      const delta = {
        x: (direction[0] * step * 100) / scene.width,
        y: (direction[1] * step * 100) / scene.height,
      };
      const spawn = editor.layout()?.spawn;
      if (editor.selected()) editor.nudge(delta);
      else if (editor.selection() === "spawn" && spawn)
        editor.edit({ type: "spawn", point: { x: spawn.x + delta.x, y: spawn.y + delta.y } });
      return true;
    }
    /** What only makes sense on the canvas. */
    function edit(e: KeyboardEvent) {
      if (!editor || e.altKey) return false;
      const command = e.key.toLowerCase();
      if (e.metaKey || e.ctrlKey) {
        if (["c", "x", "v", "d"].includes(command)) {
          if (!e.repeat) editor.transfer(command, e.shiftKey);
        } else if (command === "a") editor.layers.choose(editor.layers.assets().map((a) => a.id));
        else return false;
      } else if (command === "h") {
        if (!e.repeat) editor.toggleCollision();
      } else if (command === "b") {
        if (!e.repeat) editor.toggleDrawing();
      } else if (["backspace", "delete"].includes(command)) editor.remove();
      else return nudge(e.key, e.shiftKey);
      return true;
    }
    function run(e: KeyboardEvent) {
      const action = resolveKey(e);
      switch (action) {
        case "pause":
          return pause(!paused());
        case "walk":
          return camera?.setWalking(!camera.walking());
        case "help":
          return help?.showModal();
        case "sidebar":
          return shown() ? closePanel() : openPlace(lastPlace());
        case "phone":
          return engine.phone(!phoneOut());
        case "search":
          return focusSearch();
        case "view-fit":
          return show("fit");
        case "view-desktop":
          return show("desktop");
        case "view-tablet":
          return show("tablet");
        case "view-phone":
          return show("phone");
      }
      return false;
    }
    function focusSearch(): boolean {
      if (!isOpen()) return false;
      const candidates = root.querySelectorAll<HTMLInputElement>("input[data-search]");
      for (const input of candidates) {
        if (input.disabled || input.closest("[hidden], [data-open='false']")) continue;
        if (!input.getClientRects().length) continue;
        input.focus();
        input.select();
        return true;
      }
      return false;
    }
    function key(e: KeyboardEvent) {
      const path = e.composedPath();
      // The phone has its own keys, and what is written on it is not a shortcut.
      if (path.some((node) => node instanceof Element && node.matches(".hog-phone"))) return;
      if (!ours(e)) return;
      if (!path.includes(host)) e.stopImmediatePropagation();
      if (e.defaultPrevented || e.isComposing) return;
      // Native dialogs and menus have their own keys.
      if (open() || layer.querySelector(".menu:not([hidden])")) return;
      const active = focused();
      const field = active?.closest(fields);
      if (e.key === "Escape") {
        e.preventDefault();
        if (!e.repeat) escape(field && active instanceof HTMLElement ? active : null);
        return;
      }
      if (field || root.querySelector(popups)) return;
      if (active?.closest(steppers) && /^(Arrow|Home|End|Page)/.test(e.key)) return;
      editor?.placement.modifiers(e);
      if (editor?.gesture() || camera?.busy()) return e.preventDefault();
      if (active?.matches("button,a[href]") && ["Space", "Enter"].includes(e.code)) return;
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        void editor?.travel(e.shiftKey ? "redo" : "undo");
      } else if ((!preview() && (camera?.keydown(e) || edit(e))) || run(e) !== false)
        e.preventDefault();
    }
    host.addEventListener("keydown", key, { signal });
    window.addEventListener("keydown", (e) => !e.composedPath().includes(host) && key(e), {
      capture: true,
      signal,
    });
    host.addEventListener("phone", (e) => setPhoneOut((e as CustomEvent<boolean>).detail), {
      signal,
    });
    root.addEventListener(
      "pointerdown",
      (e) => {
        // Canvas and scrub gestures prevent the usual pointer focus transfer.
        if ((e.target as Element).closest(".lo-canvas,.sl-label"))
          (focused() as HTMLElement | null)?.blur();
      },
      { capture: true, signal },
    );
    // After a click the keys go back to the game, or Space would press the same button again.
    root.addEventListener(
      "click",
      (e) => {
        const active = focused();
        if (
          e.detail &&
          active?.matches("button,.scenery [role=treeitem]") &&
          !active.closest("dialog," + popups)
        )
          (active as HTMLElement).blur();
      },
      { signal },
    );
    window.addEventListener("resize", relayout, { signal });
    relayout();
    const kit = editor?.itch() ? createKit(editor.setting) : undefined;
    const quickListen = editor?.setting<boolean>("sfx-quick-listen", false);
    const slotted = ([id, name]: readonly [Tool, string]): Part => ({
      id,
      name,
      body: () => <slot name="tool" />,
      brief: true,
    });
    /** Every panel and its parts. Outside development the game has fewer of them. */
    const parts: Record<Place, readonly Part[]> | undefined = editor &&
      camera && {
        scene: [scenePart(editor, camera, openObject, () => shown() === "scene")],
        sound: [
          {
            id: "library",
            name: "Library",
            actions: () => (
              <Toggle
                side="top"
                tip="Quick listen (play on hover & arrow keys)"
                on={quickListen ? quickListen[0]() : false}
                change={(on) => quickListen?.[1](on)}
              >
                {icon(Volume2)}
              </Toggle>
            ),
            body: () => (
              <SfxPacks
                sounds={engine.sounds()}
                kit={kit}
                setting={editor.setting}
                active={composing()}
                quickListen={quickListen ? quickListen[0]() : false}
              />
            ),
          },
          ...(dev ? [slotted(["mix", "Mix"])] : []),
        ],
        feel: (dev ? tools.feel : tools.feel.slice(0, 1)).map(slotted),
        player: dev ? tools.player.map(slotted) : [],
      };
    const tab = (panel: Place) => {
      const all = parts?.[panel] ?? [];
      return (all.find((part) => part.id === tabs()[panel]) ?? all[0])?.id;
    };
    const composing = () => shown() === "sound" && tab("sound") === "library";
    const scrolls = createScrolls();
    /** The panels that were opened. They stay as they were left. */
    const [visited, setVisited] = createSignal<readonly Place[]>([]);
    createEffect(place, (next) => {
      if (next) setVisited((all) => (all.includes(next) ? all : [...all, next]));
    });
    if (editor) {
      createEffect(
        () => {
          const panel = shown();
          const id = panel && panel !== "object" ? tab(panel) : undefined;
          return isTool(id) ? id : null;
        },
        (tool) => engine.tool(tool),
      );
      createEffect(
        () => ({ hitboxes: hitboxes(), readouts: readouts() }),
        (what) => engine.show(what),
      );
      onCleanup(() => {
        engine.tool(null);
        engine.show({ hitboxes: false, readouts: false });
      });
    }
    let inspector: HTMLDivElement | undefined;
    // Picked on the canvas: show its settings. Picked in the sidebar: the list stays put.
    createEffect(
      () => editor?.selected()?.id,
      (id) => {
        if (!id || !inspector || inspector.matches(":hover, :focus-within")) return;
        scrolls.forget("Object");
        for (const part of inspector.querySelectorAll(".place-object .parts-panel"))
          part.scrollTop = 0;
      },
    );

    return (
      <>
        <main class="hole" aria-label="Game" />
        <Show when={isOpen()}>
          <RailHandle state={rail()} beside={beside()} update={resizeRail} />
        </Show>
        <Show when={isOpen() || visited().length}>
          <aside
            class="rail"
            aria-label="Engine"
            hidden={!isOpen()}
            data-snapping={snapping() ? "" : undefined}
          >
            <div class="ins" ref={(node) => (inspector = node)}>
              {editor && camera && parts ? (
                <>
                  <For each={places.filter(({ id }) => id === place() || visited().includes(id))}>
                    {({ id, name }) => (
                      <div class="place" hidden={shown() !== id}>
                        <Parts
                          label={name}
                          parts={parts[id]}
                          value={tab(id)}
                          change={setTab(id)}
                          active={shown() === id}
                          scrolls={scrolls}
                        />
                      </div>
                    )}
                  </For>
                  <Show when={shown() === "object"}>
                    <div class="place place-object">
                      <ObjectInspector
                        editor={editor}
                        camera={camera}
                        tab={tabs().object}
                        setTab={setTab("object")}
                        close={closePanel}
                        scrolls={scrolls}
                      />
                    </div>
                  </Show>
                </>
              ) : (
                <Components />
              )}
            </div>
            <Show when={kit && composing() && kit.any()}>{kit && <kit.Tray />}</Show>
          </aside>
        </Show>
        {editor && camera && (
          <nav class="strip" aria-label="Engine" data-labels={labels() ? "" : undefined}>
            <For each={places.filter(({ id }) => parts?.[id].length)}>
              {(one) => (
                <Action
                  variant="bare"
                  class="strip-button"
                  side="left"
                  tip={one.name}
                  hint={shown() === one.id ? "]" : undefined}
                  data-panel={one.id}
                  aria-pressed={shown() === one.id ? "true" : "false"}
                  onClick={() => openPlace(shown() === one.id ? null : one.id)}
                >
                  {icon(one.svg)}
                  <span>{one.name}</span>
                </Action>
              )}
            </For>
            <i />
            <Action
              variant="bare"
              class="strip-button pause"
              side="left"
              tip={paused() ? "Resume" : "Pause"}
              hint="F8"
              aria-pressed={paused() ? "true" : "false"}
              onClick={() => pause(!paused())}
            >
              {paused() ? icon(Play) : icon(Pause)}
              <span>{paused() ? "Resume" : "Pause"}</span>
            </Action>
            <Action
              variant="bare"
              class="strip-button"
              side="left"
              tip={camera.walking() ? "WASD walks" : "WASD moves the canvas"}
              hint="`"
              onClick={() => camera.setWalking(!camera.walking())}
            >
              {camera.walking() ? icon(Footprints) : icon(Hand)}
              <span>{camera.walking() ? "Walk" : "Move"}</span>
            </Action>
            <Flyout
              label="Snap"
              side="left"
              class="strip-button"
              trigger={
                <>
                  {icon(Magnet)}
                  <span>Snap</span>
                </>
              }
            >
              <SnapOptions editor={editor} />
            </Flyout>
            <Flyout
              label="Screen"
              side="left"
              active={preview()}
              class="strip-button"
              trigger={
                <>
                  <Show when={views.find((v) => v.id === view())} keyed>
                    {(now) => icon(now.svg)}
                  </Show>
                  <span>{preview() ? views.find((v) => v.id === view())!.name : "Screen"}</span>
                </>
              }
            >
              <For each={views}>
                {(v, i) => (
                  <Button
                    variant="bare"
                    class="fly-item"
                    data-view={v.id}
                    aria-pressed={view() === v.id ? "true" : "false"}
                    onClick={() => show(v.id)}
                  >
                    {icon(v.svg)}
                    {v.name}
                    <Kbd>{i() + 1}</Kbd>
                  </Button>
                )}
              </For>
            </Flyout>
            <Flyout
              label="Show"
              side="left"
              class="strip-button"
              trigger={
                <>
                  {icon(Eye)}
                  <span>Show</span>
                </>
              }
            >
              <For each={overlays}>
                {([name, label, glyph]) => (
                  <Check
                    label={label}
                    glyph={glyph}
                    on={editor.overlays()[name]}
                    change={() => editor.toggle(name)}
                  />
                )}
              </For>
              <Divider />
              {dev && (
                <>
                  <Check label="Hitboxes" on={hitboxes()} change={setHitboxes} />
                  <Check label="Readouts" on={readouts()} change={setReadouts} />
                </>
              )}
              <Check
                label="Depth"
                on={!!editor.depth()}
                change={(on) => editor.setDepth(on ? "colour" : null)}
              />
              <Divider />
              <Check label="Labels" on={labels()} change={setLabels} />
            </Flyout>
            <Action
              variant="bare"
              class="strip-button"
              side="left"
              tip="Exit"
              hint="Shift+Enter"
              onClick={engine.exit}
            >
              {icon(X)}
              <span>Exit</span>
            </Action>
          </nav>
        )}
        {editor && camera && (
          <>
            <ShortcutHelp ref={(node) => (help = node)} reset={resetWorkspace} />
            <Show when={editor.asking()} keyed>
              {(question) => <CreditQuestion question={question} />}
            </Show>
            <Overlays
              camera={camera}
              engine={engine}
              editor={editor}
              preview={preview()}
              paused={paused()}
              resume={() => pause(false)}
              open={openObject}
            />
          </>
        )}
      </>
    );
  }
}
