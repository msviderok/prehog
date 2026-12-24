/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createHeldKeys } from "@tanstack/solid-hotkeys";
import { createEffect, createRoot, createSignal, For, Show, onCleanup } from "solid-js";
import { escapeStep, focusShortcut, label as keyLabel, trackKeys } from "./logic/shortcuts";
import { railKey } from "./logic/workspace";
import { ShortcutHelp } from "./shortcut-help";
import { render } from "@solidjs/web";
import {
  Layers,
  LogOut,
  Monitor,
  Pencil,
  Play,
  Redo2,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Undo2,
} from "lucide";
import type { EngineHost } from "./host";
import { createCamera } from "./camera";
import { createLayoutEditor } from "./layout-editor";
import { SnapTools } from "./placement";
import { Outline } from "./layout-outline";
import { Inspector } from "./layout-inspector";
import { Components } from "./components/Components";
import { Overlays } from "./layout-overlays";
import { AssetBrowser } from "./asset-browser";
import { DraftChip, DraftPanel, Publish } from "./draft";
import { Layer, Action, Segments, Toggle, icon } from "./components/ui/Controls";
import { RailHandle } from "./components/ui/RailHandle";
import { readRail, toggleRail, type Side, type RailState } from "./logic/rails";
import { resolveKey } from "./logic/keymap";
import { fitFrame, frameLabel, type View } from "./logic/frame";
import css from "./styles/editor.css?inline";

const toolbar = 36;
/** Below this width Layers opens over the canvas instead of beside it. */
const narrow = 1120;

export function mount(
  host: HTMLElement,
  engine: EngineHost,
  options: { readonly playground: boolean },
) {
  const shadow = host.attachShadow({ mode: "open" });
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
  // The game theme does not define the editor's Play outline token.
  const frameNode = document.querySelector<HTMLElement>("[data-game-frame]");
  const ring = "--sidebar-primary";
  const previous = frameNode?.style.getPropertyValue(ring);
  frameNode?.style.setProperty(ring, getComputedStyle(root).getPropertyValue(ring));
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
    if (previous) frameNode?.style.setProperty(ring, previous);
    else frameNode?.style.removeProperty(ring);
    fonts.remove();
    shadow.replaceChildren();
  };
  function Shell() {
    const editor = options.playground ? undefined : createLayoutEditor(engine);
    const camera = editor ? createCamera(engine, editor, root) : undefined;
    releaseCamera = camera?.dispose;
    const [playing, setPlaying] = createSignal(false);
    const [view, setView] = createSignal<View>("fit");
    const listen = new AbortController();
    const { signal } = listen;
    onCleanup(() => listen.abort());
    const [focused, setFocused] = createSignal(false);
    const [slim, setSlim] = createSignal(innerWidth < narrow);
    /** In a narrow window Layers is only there while it is needed. */
    const [sheet, setSheet] = createSignal(false);
    const [draftOpen, setDraftOpen] = createSignal(false);
    let help: HTMLDialogElement | undefined;
    let search: HTMLInputElement | undefined;
    function rail(side: Side) {
      const storageKey = railKey(side);
      const [state, setState] = createSignal(readRail(side, localStorage.getItem(storageKey)));
      const [snap, setSnap] = createSignal(false);
      function update(s: RailState, snapping?: boolean) {
        setState(s);
        setSnap(!!snapping);
        if (snapping === undefined) localStorage.setItem(storageKey, JSON.stringify(s));
        queueMicrotask(layout);
      }
      return {
        state,
        snap,
        update,
        toggle: () => update(toggleRail(side, state())),
        reset: () => setState(readRail(side, null)),
      };
    }
    const left = rail("left"),
      right = rail("right");
    const rails = () => !focused() && !playing();
    const layersOpen = () => rails() && (slim() ? sheet() : left.state().open);
    const inspectorOpen = () => rails() && right.state().open;
    function toggleLayers() {
      if (slim()) setSheet((v) => !v);
      else left.toggle();
    }
    const [label, setLabel] = createSignal("");
    function layout() {
      if (signal.aborted) return;
      root.style.setProperty("--lw", left.state().width + "px");
      root.style.setProperty("--rw", right.state().width + "px");
      const insets = {
        top: toolbar,
        left: layersOpen() && !slim() ? left.state().width : 0,
        right: inspectorOpen() ? right.state().width : 0,
        bottom: 0,
      };
      const available = {
        width: innerWidth - insets.left - insets.right - 24,
        height: innerHeight - toolbar - 24,
      };
      const width = Math.min(available.width, Math.floor((available.height * 16) / 9));
      const frame = fitFrame(
        view(),
        view() === "fit" ? { width, height: Math.floor((width * 9) / 16) } : available,
      );
      setLabel(frameLabel(frame));
      const editing = !!camera && !playing();
      engine.layout({ insets, preview: editing ? null : frame, playing: playing() });
      camera?.layout(editing, frame);
    }
    function mode(play: boolean) {
      keys.reset();
      if (play) {
        editor?.placement.cancel();
        editor?.interaction.cancel();
        (shadow.activeElement as HTMLElement | null)?.blur();
        editor?.clearPeek();
        editor?.setCollision(false);
        setDraftOpen(false);
      }
      setPlaying(play);
      queueMicrotask(layout);
    }
    function size(v: View) {
      setView(v);
      queueMicrotask(layout);
    }
    const [held, setHeld] = createSignal("");
    function resetWorkspace() {
      editor?.resetWorkspace();
      camera?.resetWorkspace();
      setFocused(false);
      left.reset();
      right.reset();
      queueMicrotask(layout);
    }
    function typing(active: Element | null) {
      return !!active?.closest(
        "input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=slider],[role=combobox],[role=separator],[role=textbox]",
      );
    }
    const popups = ".lo-popover:popover-open,.ctx:popover-open";
    function escape(field: HTMLElement | null) {
      escapeStep({
        cancel: () =>
          !shadow.dispatchEvent(new Event("cancelgesture", { cancelable: true })) ||
          !!editor?.placement.cancel() ||
          !!editor?.interaction.cancel() ||
          !!camera?.cancel(),
        dismiss: () => {
          const popup = root.querySelector(popups);
          if (popup) popup.dispatchEvent(new Event("dismiss"));
          else if (field) field.blur();
          else if (editor?.peek()) editor.clearPeek();
          else if (draftOpen()) setDraftOpen(false);
          else if (slim() && sheet()) setSheet(false);
          else return false;
          return true;
        },
        leaveMode: () => {
          if (playing()) mode(false);
          else if (editor?.collision()) editor.setCollision(false);
          else return false;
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
      const direction = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[arrow];
      if (!editor || !direction) return false;
      const scene = engine.host.dimensions();
      const step = far ? editor.placement.options().step : 1;
      const delta = {
        x: (direction[0]! * step * 100) / scene.width,
        y: (direction[1]! * step * 100) / scene.height,
      };
      const spawn = editor.layout()?.spawn;
      if (editor.selected()) editor.nudge(delta);
      else if (editor.selection() === "spawn" && spawn)
        editor.edit({ type: "spawn", point: { x: spawn.x + delta.x, y: spawn.y + delta.y } });
      return true;
    }
    function key(e: KeyboardEvent) {
      const inside = e.composedPath().includes(host);
      const active = shadow.activeElement;
      const field = typing(active ?? document.activeElement);
      if (inside) e.stopPropagation();
      else if (!playing() || e.key === "`" || e.key === "Escape") e.stopImmediatePropagation();
      else return;
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key === "Escape" && e.repeat) {
        e.preventDefault();
        return;
      }
      // Native modal and SDK select own dismissal and keyboard navigation.
      if (help?.open || layer.querySelector(".menu:not([hidden])")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        escape(field && active instanceof HTMLElement ? active : null);
        return;
      }
      if (root.querySelector(popups)) return;
      editor?.placement.modifiers(e);
      if (!field && (editor?.gesture() || camera?.busy())) {
        e.preventDefault();
        return;
      }
      if (active?.matches("button,a[href]") && e.code === "Space") return;
      if (!field && !playing() && camera?.keydown(e)) {
        e.preventDefault();
        return;
      }
      if (editor && !field && !playing() && !e.altKey) {
        const command = e.key.toLowerCase();
        const mod = e.metaKey || e.ctrlKey;
        if (mod && ["c", "x", "v", "d"].includes(command)) {
          e.preventDefault();
          if (!e.repeat)
            editor.transfer(command, e.shiftKey, camera?.gutter() ?? 0, camera?.foot() ?? 0);
          return;
        }
        if (!mod && command === "h" && !e.repeat) {
          e.preventDefault();
          editor.toggleCollision();
          return;
        }
        if (mod && command === "a") {
          e.preventDefault();
          editor.layers.choose(editor.layers.assets().map((a) => a.id));
          return;
        }
        if (mod && command === "z") {
          e.preventDefault();
          editor.travel(e.shiftKey ? "redo" : "undo");
          return;
        }
        if (!mod && ["Backspace", "Delete"].includes(e.key)) {
          e.preventDefault();
          editor.remove();
          return;
        }
        if (!mod && nudge(e.key, e.shiftKey)) {
          e.preventDefault();
          return;
        }
      }
      const action = resolveKey(e, playing() ? "play" : "edit", field);
      if (!action) return;
      if (
        action === "focus" &&
        (!editor || !focusShortcut(e, !!active || document.activeElement !== document.body))
      )
        return;
      if (focused() && ["toggle-left", "toggle-right", "search", "assets"].includes(action))
        setFocused(false);
      e.preventDefault();
      switch (action) {
        case "focus":
          setFocused((v) => !v);
          queueMicrotask(layout);
          break;
        case "help":
          help?.showModal();
          break;
        case "toggle-mode":
          mode(!playing());
          break;
        case "toggle-left":
          toggleLayers();
          break;
        case "toggle-right":
          right.toggle();
          break;
        case "search":
          showLayers();
          queueMicrotask(() => search?.focus());
          break;
        case "assets":
          if (layersOpen()) editor?.setAssetsOpen(!editor.assetsOpen());
          else {
            showLayers();
            editor?.setAssetsOpen(true);
          }
          break;
        case "view-fit":
          size("fit");
          break;
        case "view-tablet":
          size("tablet");
          break;
        case "view-phone":
          size("phone");
          break;
      }
    }
    function showLayers() {
      if (slim()) setSheet(true);
      else if (!left.state().open) left.toggle();
      queueMicrotask(layout);
    }
    host.addEventListener("keydown", key, { signal });
    const keys = trackKeys(
      () =>
        createRoot((disposeKeys) => {
          const heldKeys = createHeldKeys();
          createEffect(heldKeys, (names) => {
            setHeld(
              editor && !playing() && !typing(shadow.activeElement) && !help?.open
                ? names.map(keyLabel).join(" ")
                : "",
            );
          });
          return disposeKeys;
        }),
      (event) => {
        if (!event.composedPath().includes(host)) key(event);
      },
    );
    onCleanup(keys.dispose);
    root.addEventListener(
      "pointerdown",
      (e) => {
        const target = e.target as Element;
        const canvas = target.closest(".lo-canvas");
        // Canvas and scrub gestures prevent the usual pointer focus transfer.
        if (canvas || target.closest(".sl-label"))
          (shadow.activeElement as HTMLElement | null)?.blur();
        if (canvas) setSheet(false);
        if (playing() && !target.closest(".tb")) mode(false);
      },
      { capture: true, signal },
    );
    window.addEventListener(
      "resize",
      () => {
        setSlim(innerWidth < narrow);
        queueMicrotask(layout);
      },
      { signal },
    );
    queueMicrotask(layout);
    // What is picked on the canvas or in Layers shows up in the inspector, so the draft steps aside.
    let fromDraft = false;
    if (editor)
      createEffect(
        () => editor.selection(),
        (id) => {
          if (id && !fromDraft) setDraftOpen(false);
          fromDraft = false;
        },
      );
    const views = [
      { id: "fit", name: "Desktop", svg: Monitor },
      { id: "tablet", name: "Tablet", svg: Tablet },
      { id: "phone", name: "Phone", svg: Smartphone },
    ] as const;
    const overlays = [
      ["Obstacles", "Collision boxes", "lo-obst"],
      ["Triggers", "Encounters", "lo-enc"],
      ["Floor", "Floor and spawn", "lo-world"],
      ["Perspective", "Perspective", "lo-depth"],
    ] as const;
    const sceneName = () => editor?.scene() ?? engine.host.scene();
    const ghost = { "data-variant": "ghost", "data-size": "icon" } as const;
    return (
      <>
        <header
          class="tb"
          role="toolbar"
          aria-label="Engine"
          data-playing={playing() ? "" : undefined}
        >
          <div class="tb-group">
            {editor && (
              <Toggle tip="Layers" hint="[" class="edit" on={layersOpen()} change={toggleLayers}>
                {icon(Layers)}
              </Toggle>
            )}
            <b class="tb-scene">/{sceneName()}</b>
            {editor && (
              <span class="tb-group edit" role="group" aria-label="History">
                <Action
                  {...ghost}
                  tip="Undo"
                  hint="⌘Z"
                  disabled={!editor.target("undo")}
                  onClick={() => editor.travel("undo")}
                >
                  {icon(Undo2)}
                </Action>
                <Action
                  {...ghost}
                  tip="Redo"
                  hint="⇧⌘Z"
                  disabled={!editor.target("redo")}
                  onClick={() => editor.travel("redo")}
                >
                  {icon(Redo2)}
                </Action>
              </span>
            )}
          </div>
          <div class="tb-group">
            <Segments label="Screen" value={view()}>
              <For each={views}>
                {(v, i) => (
                  <Action
                    tip={v.name + (view() === v.id ? " · " + label() : "")}
                    hint={String(i() + 1)}
                    data-view={v.id}
                    aria-label={v.name}
                    aria-pressed={view() === v.id ? "true" : "false"}
                    onClick={() => size(v.id)}
                  >
                    {icon(v.svg)}
                  </Action>
                )}
              </For>
            </Segments>
            {editor && (
              <span class="tb-group edit" role="group" aria-label="Show on the canvas">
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
              </span>
            )}
            {editor && <SnapTools editor={editor} />}
          </div>
          <div class="tb-group">
            {editor && (
              <>
                <DraftChip
                  editor={editor}
                  open={draftOpen()}
                  toggle={() => setDraftOpen((v) => !v)}
                />
                <Publish editor={editor} />
              </>
            )}
            <Action
              class="button tb-play"
              data-on={playing() ? "" : undefined}
              tip={playing() ? "Back to editing" : "Walk through the draft"}
              hint="`"
              onClick={() => mode(!playing())}
            >
              {playing() ? icon(Pencil) : icon(Play)}
              {playing() ? "Edit" : "Play"}
            </Action>
            <span class="sep" />
            <Toggle
              tip="Inspector"
              hint="]"
              class="edit"
              on={inspectorOpen()}
              change={right.toggle}
            >
              {icon(SlidersHorizontal)}
            </Toggle>
            <Action {...ghost} tip="Close the engine" onClick={engine.exit}>
              {icon(LogOut)}
            </Action>
          </div>
        </header>
        <div class="body">
          <Show when={editor && layersOpen()}>
            <aside
              class="rail left"
              aria-label="Layers"
              data-sheet={slim() ? "" : undefined}
              data-snapping={left.snap() ? "" : undefined}
            >
              <Outline editor={editor!} camera={camera!} field={(node) => (search = node)} />
              <AssetBrowser editor={editor!} />
            </aside>
          </Show>
          <Show when={editor && rails() && !slim()}>
            <RailHandle side="left" state={left.state()} update={left.update} />
          </Show>
          <main class="hole" aria-label="Game" />
          <Show when={rails()}>
            <RailHandle side="right" state={right.state()} update={right.update} />
          </Show>
          <Show when={inspectorOpen()}>
            <aside
              class="rail right"
              aria-label="Inspector"
              data-snapping={right.snap() ? "" : undefined}
            >
              {editor ? (
                <Inspector editor={editor} camera={camera!} />
              ) : (
                <div class="ins">
                  <Components />
                </div>
              )}
            </aside>
          </Show>
          <Show when={editor && draftOpen() && !playing()}>
            <DraftPanel
              editor={editor!}
              close={() => setDraftOpen(false)}
              show={(id) => {
                fromDraft = editor!.selection() !== id;
                editor!.select(id);
                camera!.reveal(id);
              }}
            />
          </Show>
        </div>
        {editor && (
          <>
            <ShortcutHelp ref={(node) => (help = node)} reset={resetWorkspace} />
            <Overlays
              held={held()}
              help={() => help?.showModal()}
              camera={camera!}
              engine={engine}
              editor={editor}
              playing={playing()}
            />
          </>
        )}
      </>
    );
  }
}
