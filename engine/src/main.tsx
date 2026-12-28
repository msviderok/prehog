/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createSignal, For, Show, onCleanup } from "solid-js";
import { render } from "@solidjs/web";
import {
  Footprints,
  Hand,
  LayoutGrid,
  Monitor,
  Pause,
  Play,
  Smartphone,
  SquarePlus,
  Tablet,
  X,
} from "lucide";
import type { EngineHost } from "./host";
import { AssetBrowser } from "./asset-browser";
import { SfxPacks } from "./components/SfxPacks";
import { createCamera } from "./camera";
import { Components } from "./components/Components";
import { Button } from "./components/ui/Button";
import { Action, Layer, Section, Segments, Toggle, icon, sections } from "./components/ui/Controls";
import { RailHandle } from "./components/ui/RailHandle";
import { CreditQuestion } from "./credit-question";
import { createLayoutEditor, type LayoutEditor } from "./layout-editor";
import { ObjectInspector, SceneInspector } from "./layout-inspector";
import { Overlays } from "./layout-overlays";
import { fitFrame, readView, saveView, type View } from "./logic/frame";
import { engineKey, resolveKey } from "./logic/keymap";
import { readRail, toggleRail, type RailState } from "./logic/rails";
import { escapeStep } from "./logic/shortcuts";
import { railKey } from "./logic/workspace";
import { SnapTools } from "./placement";
import { Scenery } from "./scenery";
import { ShortcutHelp } from "./shortcut-help";
import css from "./styles/editor.css?inline";

const ghost = { "data-variant": "ghost", "data-size": "icon" } as const;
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
const arrows: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const popups = ".lo-popover:popover-open,.ctx:popover-open";
const fields =
  "input:not([type=range],[type=checkbox]),textarea,select,[role=combobox],[role=textbox]";
/** They have the arrow keys, and nothing else. */
const steppers = "input[type=range],[role=slider],[role=separator]";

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
  let releaseCamera: (() => void) | undefined;
  const dispose = render(
    () => (
      <Layer value={layer}>
        <Shell />
      </Layer>
    ),
    root,
  );
  return () => {
    releaseCamera?.();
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
    const camera =
      editor &&
      createCamera(engine, editor, root, () => {
        if (!paused()) engine.jump();
      });
    releaseCamera = camera?.dispose;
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
      const right = rail().open ? rail().width : 0;
      const available = { width: innerWidth - right - 24, height: innerHeight - 24 };
      engine.layout({
        insets: { top: 0, right, bottom: 0, left: 0 },
        preview: preview() ? fitFrame(view(), available) : null,
      });
      camera?.layout(!preview());
    }
    const relayout = () => queueMicrotask(layout);
    function resizeRail(next: RailState, snap?: boolean) {
      setRail(next);
      setSnapping(!!snap);
      if (snap === undefined) localStorage.setItem(railKey, JSON.stringify(next));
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
          const shown = root.querySelector(popups);
          if (shown) shown.dispatchEvent(new Event("dismiss"));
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
          if (!editor?.collision()) return false;
          editor.setCollision(false);
          return true;
        },
        deselect: () => {
          if (!editor?.selection()) return false;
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
          return resizeRail(toggleRail(rail()));
        case "phone":
          return engine.phone(!phoneOut());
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
      if (field || active?.closest(steppers) || root.querySelector(popups)) return;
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
        if (e.detail && active?.matches("button") && !active.closest("dialog," + popups))
          (active as HTMLElement).blur();
      },
      { signal },
    );
    window.addEventListener("resize", relayout, { signal });
    relayout();
    if (editor && (sections()["ins-debug"] ?? false)) engine.debug(true);
    let inspector: HTMLDivElement | undefined;
    // Picked on the canvas: show its settings. Picked in the sidebar: the list stays put.
    createEffect(
      () => editor?.selected()?.id,
      (id) => {
        if (id && inspector && !inspector.matches(":hover, :focus-within")) inspector.scrollTop = 0;
      },
    );

    return (
      <>
        <main class="hole" aria-label="Game" />
        <RailHandle state={rail()} update={resizeRail} />
        <Show when={rail().open}>
          <aside class="rail" aria-label="Engine" data-snapping={snapping() ? "" : undefined}>
            {editor && camera ? (
              <>
                <div class="top">
                  <div class="group">
                    <Toggle
                      tip={paused() ? "Resume" : "Pause"}
                      hint="F8"
                      class="pause"
                      on={paused()}
                      change={pause}
                    >
                      {paused() ? icon(Play) : icon(Pause)}
                    </Toggle>
                    <Toggle
                      tip={camera.walking() ? "WASD walks" : "WASD moves the canvas"}
                      hint="`"
                      on={!camera.walking()}
                      change={(on) => camera.setWalking(!on)}
                    >
                      {camera.walking() ? icon(Footprints) : icon(Hand)}
                    </Toggle>
                    <SnapTools editor={editor} />
                  </div>
                  <Action {...ghost} tip="Close" hint="Shift+Enter" onClick={engine.exit}>
                    {icon(X)}
                  </Action>
                </div>
                <div class="top">
                  <Segments label="Screen" value={view()}>
                    <For each={views}>
                      {(v, i) => (
                        <Action
                          tip={v.name}
                          hint={String(i() + 1)}
                          data-view={v.id}
                          aria-pressed={view() === v.id ? "true" : "false"}
                          onClick={() => show(v.id)}
                        >
                          {icon(v.svg)}
                        </Action>
                      )}
                    </For>
                  </Segments>
                  <div class="group" role="group" aria-label="Show on the canvas">
                    <For each={overlays}>
                      {([name, tip, glyph]) => (
                        <Toggle
                          tip={tip}
                          on={editor.overlays()[name]}
                          change={() => editor.toggle(name)}
                        >
                          <span class={"lo-glyph " + glyph} />
                        </Toggle>
                      )}
                    </For>
                  </div>
                </div>
                <div class="ins" ref={(node) => (inspector = node)}>
                  <ObjectInspector editor={editor} camera={camera} />
                  <SceneInspector editor={editor} />
                  <Section
                    id="ins-scenery"
                    title="Scenery"
                    action={
                      <Toggle
                        tip="Draw collision boxes"
                        hint="B"
                        on={editor.drawing()}
                        change={editor.toggleDrawing}
                      >
                        {icon(SquarePlus)}
                      </Toggle>
                    }
                  >
                    <Scenery editor={editor} camera={camera} />
                  </Section>
                  <AssetBrowser editor={editor} sounds={engine.sounds()} />
                  <SfxPacks sounds={engine.sounds()} sectionId="ins-sfx" closed />
                  <Section id="ins-debug" title="Debug" closed change={engine.debug}>
                    <slot name="debug" />
                  </Section>
                </div>
              </>
            ) : (
              <div class="ins">
                <Components />
              </div>
            )}
          </aside>
        </Show>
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
            />
          </>
        )}
      </>
    );
  }
}

/** Temporary: two ways to show the selected object, until one is picked. */
