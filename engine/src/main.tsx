/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createHeldKeys } from "@tanstack/solid-hotkeys";
import { createEffect, createRoot, createSignal, For, Show, onCleanup } from "solid-js";
import { escapeStep, focusShortcut, label as keyLabel, trackKeys } from "./logic/shortcuts";
import { railKey } from "./logic/workspace";
import { ShortcutHelp } from "./shortcut-help";
import { render } from "@solidjs/web";
import { Monitor, Tablet, Smartphone, LogOut, GripVertical } from "lucide";
import type { EngineHost } from "./host";
import { createCamera } from "./camera";
import { createLayoutEditor } from "./layout-editor";
import { SnapTools } from "./placement";
import { Outline, titleCase } from "./layout-outline";
import { AdjustmentExample, Inspector } from "./layout-inspector";
import { Overlays } from "./layout-overlays";
import { Button } from "./components/ui/Button";
import { Publish, Revisions } from "./revisions";
import { draftLabels } from "./logic/draft-status";
import { Layer, Action, Segments, icon } from "./components/ui/Controls";
import { RailHandle } from "./components/ui/RailHandle";
import { readRail, toggleRail, type Side, type RailState } from "./logic/rails";
import { resolveKey } from "./logic/keymap";
import { fitFrame, frameLabel, type View } from "./logic/frame";
import css from "./styles/editor.css?inline";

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
    let help: HTMLDialogElement | undefined;
    function rail(side: Side) {
      const storageKey = railKey(side);
      function initialRail() {
        const stored = localStorage.getItem(storageKey);
        if (stored || innerWidth > 1280) return readRail(side, stored);
        const width = side === "left" ? 248 : 296;
        return { open: true, width, last: width };
      }
      const [state, setState] = createSignal(initialRail());
      const [snap, setSnap] = createSignal(false);
      function update(s: RailState, snapping?: boolean) {
        setState(s);
        setSnap(!!snapping);
        if (snapping === undefined) localStorage.setItem(storageKey, JSON.stringify(s));
        queueMicrotask(layout);
      }
      const toggle = () => update(toggleRail(side, state()));
      const Handle = () => <RailHandle side={side} state={state()} update={update} />;
      const Strip = () => (
        <Action
          class={"strip " + side}
          tip={side === "left" ? "Show layers" : "Show inspector"}
          hint={side === "left" ? "[" : "]"}
          onClick={toggle}
        >
          {icon(GripVertical)}
        </Action>
      );
      return {
        state,
        snap,
        toggle,
        Handle,
        Strip,
        width: () => (focused() ? 0 : state().open ? state().width : 12),
        resize() {
          if (!localStorage.getItem(storageKey)) setState(initialRail());
        },
      };
    }
    const left = rail("left"),
      right = rail("right");
    const [label, setLabel] = createSignal("");
    function layout() {
      if (signal.aborted) return;
      const insets = { top: 36, left: left.width(), right: right.width(), bottom: 0 };
      root.style.setProperty("--lw", insets.left + "px");
      root.style.setProperty("--rw", insets.right + "px");
      const available = {
        width: innerWidth - insets.left - insets.right - 24,
        height: innerHeight - 60,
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
      left.resize();
      right.resize();
      queueMicrotask(layout);
    }
    function typing(active: Element | null) {
      return !!active?.closest(
        "input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=slider],[role=combobox],[role=separator],[role=textbox]",
      );
    }
    function escape(field: HTMLElement | null) {
      escapeStep({
        cancel: () =>
          !shadow.dispatchEvent(new Event("cancelgesture", { cancelable: true })) ||
          !!editor?.placement.cancel() ||
          !!editor?.interaction.cancel() ||
          !!camera?.cancel(),
        dismiss: () => {
          const popup = root.querySelector(".lo-popover:popover-open,.lo-layer-menu");
          if (popup) popup.dispatchEvent(new Event("dismiss"));
          else if (field) field.blur();
          else return false;
          return true;
        },
        leaveMode: () => {
          if (playing()) mode(false);
          else if (editor?.peek()) editor.clearPeek();
          else if (editor?.collision()) editor.setCollision(false);
          else return false;
          return true;
        },
        deselect: () => {
          if (!editor?.selection()) return false;
          editor.select(null);
          return true;
        },
        exit: engine.exit,
      });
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
      const popup = root.querySelector(".lo-popover:popover-open,.lo-layer-menu,.lo-picker");
      if (e.key === "Escape") {
        e.preventDefault();
        escape(field && active instanceof HTMLElement ? active : null);
        return;
      }
      if (popup) return;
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
        if ((e.metaKey || e.ctrlKey) && ["c", "x", "v", "d"].includes(command)) {
          e.preventDefault();
          if (!e.repeat) editor.transfer(command, e.shiftKey, camera?.gutter() ?? 0);
          return;
        }
        if (!e.metaKey && !e.ctrlKey && command === "h" && !e.repeat) {
          e.preventDefault();
          editor.toggleCollision();
          return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a") {
          e.preventDefault();
          editor.layers.choose(editor.layers.assets().map((a) => a.id));
          return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          editor.travel(e.shiftKey ? "redo" : "undo");
          return;
        }
        if (!e.metaKey && !e.ctrlKey && ["Backspace", "Delete"].includes(e.key)) {
          e.preventDefault();
          editor.remove();
          return;
        }
        const step = e.shiftKey ? 1 : 0.1;
        const delta = {
          ArrowLeft: { x: -step, y: 0 },
          ArrowRight: { x: step, y: 0 },
          ArrowUp: { x: 0, y: -step },
          ArrowDown: { x: 0, y: step },
        }[e.key];
        if (!e.metaKey && !e.ctrlKey && delta) {
          const item = editor.selected();
          const spawn = editor.layout()?.spawn;
          if (item) editor.nudge(delta);
          else if (editor.selection() === "spawn" && spawn) {
            editor.edit({ type: "spawn", point: { x: spawn.x + delta.x, y: spawn.y + delta.y } });
          }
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
      if (focused() && (action === "toggle-left" || action === "toggle-right")) return;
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
          left.toggle();
          break;
        case "toggle-right":
          right.toggle();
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
        case "cancel":
          (active as HTMLElement | null)?.blur();
          break;
      }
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
        // Canvas and scrub gestures prevent the usual pointer focus transfer.
        if (target.closest(".lo-canvas,.sl-label"))
          (shadow.activeElement as HTMLElement | null)?.blur();
        if (playing() && !target.closest("[data-mode]")) mode(false);
      },
      { capture: true, signal },
    );
    window.addEventListener(
      "resize",
      () => {
        left.resize();
        right.resize();
        queueMicrotask(layout);
      },
      { signal },
    );
    queueMicrotask(layout);
    const views = [
      { id: "fit", name: "Fit", svg: Monitor },
      { id: "tablet", name: "Tablet", svg: Tablet },
      { id: "phone", name: "Phone", svg: Smartphone },
    ] as const;
    const overlays = [
      ["Obstacles", "lo-obst"],
      ["Triggers", "lo-enc"],
      ["Floor", "lo-world"],
      ["Perspective", "lo-world"],
    ] as const;
    const sceneName = () => editor?.scene() ?? engine.host.scene();
    return (
      <>
        <header class="tb">
          <div class="tb-path">
            <b>/{sceneName()}</b> · {titleCase(sceneName())} · {editor ? "Layout" : "Components"}
          </div>
          <div class="tb-view">
            <Segments label="Preview width" value={view()}>
              <For each={views}>
                {(v) => (
                  <Action
                    tip={v.name + " width"}
                    hint={String(views.indexOf(v) + 1)}
                    data-view={v.id}
                    aria-pressed={view() === v.id ? "true" : "false"}
                    onClick={() => size(v.id)}
                  >
                    {icon(v.svg)}
                    {v.name}
                  </Action>
                )}
              </For>
            </Segments>
            <span class="tb-dims" title="Scaled to fit between the rails">
              {label()}
            </span>
            {editor && (
              <span class="seg lo-overlays" role="group" aria-label="Overlays">
                <For each={overlays}>
                  {([name, glyph]) => (
                    <Button
                      class="button ghost"
                      data-variant="ghost"
                      aria-pressed={editor.overlays()[name] ? "true" : "false"}
                      onClick={() => editor.toggle(name)}
                    >
                      <span class={`lo-glyph ${glyph}`} />
                      {name}
                    </Button>
                  )}
                </For>
              </span>
            )}
            {editor && <SnapTools editor={editor} />}
          </div>
          <div class="tb-end">
            {editor && (
              <span class="lo-draft" data-state={editor.status()} role="status">
                <span class="lo-dot" />
                {draftLabels[editor.status()]}
              </span>
            )}
            {editor && <Publish editor={editor} />}
            <span class="sep" />
            <Segments label="Mode" value={playing() ? "play" : "edit"}>
              <Button
                data-mode=""
                aria-pressed={!playing() ? "true" : "false"}
                onClick={() => mode(false)}
              >
                Edit
              </Button>
              <Button
                data-mode=""
                aria-pressed={playing() ? "true" : "false"}
                onClick={() => mode(true)}
              >
                Play
              </Button>
            </Segments>
            <Action tip="Exit engine" data-variant="ghost" data-size="icon" onClick={engine.exit}>
              {icon(LogOut)}
            </Action>
          </div>
        </header>
        <div class="body" data-focus={focused() ? "" : undefined}>
          <Show when={left.state().open} fallback={<left.Strip />}>
            <aside
              class="rail left"
              aria-label="Layers"
              data-snapping={left.snap() ? "" : undefined}
            >
              {editor && (
                <>
                  <Outline editor={editor} />
                  <Show when={!editor.revisionsRight()}>
                    <Revisions editor={editor} />
                  </Show>
                </>
              )}
            </aside>
            <left.Handle />
          </Show>
          <main class="hole" aria-label="Game" />
          <Show when={right.state().open} fallback={<right.Strip />}>
            <right.Handle />
            <aside
              class="rail right"
              aria-label="Inspector"
              data-snapping={right.snap() ? "" : undefined}
            >
              {editor ? (
                <>
                  <Inspector editor={editor} />
                  <Show when={editor.revisionsRight()}>
                    <Revisions editor={editor} />
                  </Show>
                </>
              ) : (
                <AdjustmentExample />
              )}
            </aside>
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
