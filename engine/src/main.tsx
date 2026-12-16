/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createSignal, For, Show, onCleanup, flush } from "solid-js";
import { render } from "@solidjs/web";
import {
  Monitor,
  Tablet,
  Smartphone,
  Play,
  Pencil,
  Upload,
  TriangleAlert,
  LogOut,
  GripVertical,
} from "lucide";
import { onHall, type HallApi } from "../../engine-bridge/hall";
import type { EngineHost } from "./host";
import { floorEditor } from "./floor";
import { Layer, Action, Segments, icon } from "./components/ui/Controls";
import { RailHandle } from "./components/ui/RailHandle";
import { readRail, toggleRail, type Side, type RailState } from "./logic/rails";
import { resolveKey } from "./logic/keymap";
import { fitFrame, frameLabel, type View } from "./logic/frame";
import css from "./styles/editor.css?inline";

export function mount(
  host: HTMLElement,
  engine: EngineHost,
  _options: { readonly playground: boolean },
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
  let dispose: (() => void) | undefined;
  const off = onHall((hall) => {
    dispose?.();
    dispose = render(
      () => (
        <Layer value={layer}>
          <Shell hall={hall} />
        </Layer>
      ),
      root,
    );
  });
  return () => {
    off();
    dispose?.();
    if (previous) frameNode?.style.setProperty(ring, previous);
    else frameNode?.style.removeProperty(ring);
    fonts.remove();
    shadow.replaceChildren();
  };
  function Shell(p: { hall: HallApi | null }) {
    const hall = p.hall;
    const editor = floorEditor(hall),
      remote = editor.remote;
    const [playing, setPlaying] = createSignal(false);
    const [view, setView] = createSignal<View>("fit");
    const [scene, setScene] = createSignal(engine.scenePath());
    onCleanup(engine.onScene(setScene));
    const listen = new AbortController(),
      { signal } = listen;
    const shield = document.createElement("div"),
      cmp = document.createElement("span");
    shield.className = "shield";
    cmp.className = "cmp";
    cmp.textContent = "Comparing · kept texture";
    onCleanup(() => {
      listen.abort();
      shield.remove();
      cmp.remove();
    });
    function rail(side: Side) {
      const railKey = "prehog.engine.rail." + side + ".v1";
      const [state, setState] = createSignal(readRail(side, localStorage.getItem(railKey)));
      const [snap, setSnap] = createSignal(false);
      function update(s: RailState, snapping?: boolean) {
        setState(s);
        setSnap(!!snapping);
        if (snapping === undefined) localStorage.setItem(railKey, JSON.stringify(s));
        queueMicrotask(layout);
      }
      const toggle = () => update(toggleRail(side, state()));
      const Handle = () => <RailHandle side={side} state={state()} update={update} />;
      const Strip = () => (
        <Action
          class={"strip " + side}
          tip={side === "left" ? "Show library" : "Show inspector"}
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
        width: () => (state().open ? state().width : 12),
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
      const frame = fitFrame(view(), {
        width: innerWidth - insets.left - insets.right - 24,
        height: innerHeight - 60,
      });
      setLabel(frameLabel(frame));
      engine.layout({ insets, preview: view() === "fit" ? null : frame, playing: playing() });
      const r = document.querySelector("[data-game-frame]")?.getBoundingClientRect();
      if (!r) return;
      Object.assign(shield.style, {
        left: r.left + "px",
        top: r.top + "px",
        width: r.width + "px",
        height: r.height + "px",
      });
      Object.assign(cmp.style, { left: r.left + r.width / 2 + "px", top: r.top + 10 + "px" });
      if (playing()) shield.remove();
      else shadow.insertBefore(shield, layer);
      if (editor.comparing()) shadow.insertBefore(cmp, layer);
      else cmp.remove();
    }
    createEffect(editor.comparing, (active) => {
      if (!active) cmp.remove();
    });
    function over(e?: PointerEvent) {
      const r = hall?.rectOf("floor");
      const inside = !!(
        e &&
        r &&
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom
      );
      shield.toggleAttribute("data-over", inside);
      hall?.highlight(inside ? "floor" : null);
    }
    shield.onpointermove = over;
    shield.onpointerleave = () => over();
    function mode(play: boolean) {
      if (play) {
        editor.restore();
        over();
        hall?.focusGame();
      }
      setPlaying(play);
      queueMicrotask(layout);
    }
    function size(v: View) {
      setView(v);
      queueMicrotask(layout);
    }
    function reveal(side: Side, selector: string) {
      const targetRail = side === "left" ? left : right;
      if (!targetRail.state().open) targetRail.toggle();
      flush();
      if (side === "right") {
        root.querySelector<HTMLElement>(".live[data-open=false] .sect")?.click();
        flush();
      }
      const el = root.querySelector<HTMLElement>(selector);
      el?.scrollIntoView({ block: "nearest" });
      if (side === "left") el?.focus();
      else el?.click();
    }
    function key(e: KeyboardEvent) {
      const inside = e.composedPath().includes(host);
      if (inside) e.stopPropagation();
      else if (!playing() || e.key === "`") e.stopImmediatePropagation();
      else return;
      if (e.key === "`") e.preventDefault();
      if (e.type === "keyup") {
        if (e.key.toLowerCase() === "c" && editor.comparing()) {
          editor.compare(false);
          queueMicrotask(layout);
        }
        return;
      }
      if (e.key === "Escape" && layer.querySelector(".menu:not([hidden]),.tip:not([hidden])"))
        return;
      const action = resolveKey(
        e,
        playing() ? "play" : "edit",
        inside && shadow.activeElement instanceof HTMLInputElement,
      );
      if (!action) return;
      e.preventDefault();
      switch (action) {
        case "toggle-mode":
          mode(!playing());
          break;
        case "search":
          reveal("left", ".input input");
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
          (shadow.activeElement as HTMLElement | null)?.blur();
          editor.restore();
          queueMicrotask(layout);
          break;
        case "compare-start":
          editor.compare(true);
          queueMicrotask(layout);
          break;
        case "favorite":
          if (hall) editor.library.favorite();
          break;
        case "undo":
        case "redo":
          editor.travel(action === "undo");
          break;
        case "publish":
          void remote.publish();
      }
    }
    for (const type of ["keydown", "keyup"] as const) {
      host.addEventListener(type, key, { signal });
      window.addEventListener(
        type,
        (e) => {
          if (!e.composedPath().includes(host)) key(e);
        },
        { capture: true, signal },
      );
    }
    root.addEventListener(
      "pointerdown",
      (e) => {
        if (playing() && !(e.target as Element).closest("[data-mode]")) mode(false);
      },
      { capture: true, signal },
    );
    window.addEventListener("resize", layout, { signal });
    queueMicrotask(layout);
    const views = [
      { id: "fit", name: "Fit", svg: Monitor },
      { id: "tablet", name: "Tablet", svg: Tablet },
      { id: "phone", name: "Phone", svg: Smartphone },
    ] as const;
    return (
      <>
        <header class="tb">
          <div class="tb-path">
            <b>{scene()}</b> · Personal hall
          </div>
          <div class="tb-view">
            <Action
              data-mode=""
              aria-pressed={playing() ? "true" : "false"}
              tip={playing() ? "Back to edit" : "Play the game"}
              hint="`"
              onClick={() => mode(!playing())}
            >
              {icon(playing() ? Pencil : Play)}
              {playing() ? "Playing" : "Play"}
            </Action>
            <span class="sep" />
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
          </div>
          <div class="tb-end">
            <span
              class="draft"
              data-state={remote.status()}
              title={hall?.publishing ? undefined : "Publishing needs an admin session"}
            >
              <span class="dot" />
              {remote.label()}
            </span>
            <Show when={hall?.publishing}>
              <Action
                data-variant={remote.needs() ? "warn" : "primary"}
                disabled={remote.busy() || remote.status() === "live"}
                tip={
                  remote.needs()
                    ? "Pick a license before publishing"
                    : remote.status() === "live"
                      ? "Live already matches the draft"
                      : "Publish draft to the live hall"
                }
                hint="⌘↵"
                onClick={() =>
                  remote.needs() ? reveal("right", ".licfix .select") : void remote.publish()
                }
              >
                {icon(remote.needs() ? TriangleAlert : Upload)}
                {remote.needs() ? "License?" : remote.busy() ? "Publishing…" : "Publish"}
              </Action>
              <span class="sep" />
            </Show>
            <Action
              tip="Exit engine · draft is kept"
              data-variant="ghost"
              data-size="icon"
              onClick={engine.exit}
            >
              {icon(LogOut)}
            </Action>
          </div>
        </header>
        <div class="body">
          <Show when={left.state().open} fallback={<left.Strip />}>
            <aside
              style={{ "box-sizing": "border-box" }}
              class="rail left"
              aria-label="Library"
              inert={!hall}
              data-snapping={left.snap() ? "" : undefined}
            >
              <editor.library.Library />
            </aside>
            <left.Handle />
          </Show>
          <main class="hole" aria-label="Game" />
          <Show when={right.state().open} fallback={<right.Strip />}>
            <right.Handle />
            <aside
              style={{ "box-sizing": "border-box" }}
              class="rail right"
              aria-label="Inspector"
              data-snapping={right.snap() ? "" : undefined}
            >
              <editor.Inspector />
            </aside>
          </Show>
        </div>
      </>
    );
  }
}
