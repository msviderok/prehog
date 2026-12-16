import { Button } from "@/components/ui/button";
import { BoxIcon } from "lucide-solid";
import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";
import { editorURL, gameURL } from "../../../engine-bridge/url";

import { layout, type EngineHost } from "../../../engine/src/host";
import "./engine-frame.css";
export function EngineToggle() {
  if (typeof window === "undefined" || window.parent !== window) return null;
  const [open, setOpen] = createSignal(false);
  const desktop = matchMedia("(min-width:1280px) and (min-height:720px)");
  const [enabled, setEnabled] = createSignal(desktop.matches);
  let dispose: (() => void) | undefined;
  let element: HTMLElement | undefined;
  const url = (next: URL) => History.prototype.replaceState.call(history, history.state, "", next);
  function detach() {
    dispose?.();
    dispose = undefined;
    element?.remove();
    element = undefined;
    const root = document.documentElement;
    root.removeAttribute("data-engine");
    root.removeAttribute("data-engine-playing");
    for (const key of ["width", "height", "top", "left", "scale"])
      root.style.removeProperty("--engine-frame-" + key);
    setOpen(false);
  }
  function exit() {
    detach();
    url(gameURL(location.href));
  }
  async function enter(playground = false) {
    if (!desktop.matches || element) return;
    const host = document.createElement("div");
    element = host;
    host.className = "engine-host";
    host.dataset.engineHost = "";
    document.body.append(host);
    setOpen(true);
    url(editorURL(location.href, playground));
    const engine: EngineHost = {
      layout,
      exit,
      scenePath: () => location.pathname,
      onScene(listener) {
        const change = () => listener(location.pathname);
        window.addEventListener("prehog:navigation", change);
        return () => window.removeEventListener("prehog:navigation", change);
      },
    };
    try {
      const path = "/engine/assets/editor.js";
      const { mount } = await import(/* @vite-ignore */ path);
      if (element === host) dispose = mount(host, engine, { playground });
    } catch (error) {
      detach();
      throw error;
    }
  }
  onMount(() => {
    const change = () => {
      setEnabled(desktop.matches);
      if (!desktop.matches) detach();
      else {
        const mode = new URL(location.href).searchParams.get("engine");
        if (mode !== null && ["", "true", "1", "components"].includes(mode))
          void enter(mode === "components");
      }
    };
    change();
    desktop.addEventListener("change", change);
    onCleanup(() => {
      desktop.removeEventListener("change", change);
      detach();
    });
  });
  return (
    <Portal>
      <Show when={enabled() && !open()}>
        <div
          data-surface="hud"
          data-interactive="true"
          class="fixed right-4 bottom-4 z-(--z-tooltip)"
        >
          <Button
            variant="outline"
            size="sm"
            class="font-hud shadow-sm"
            title="Open engine mode"
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") event.stopPropagation();
            }}
            onClick={() => void enter()}
          >
            <BoxIcon aria-hidden="true" /> Engine
          </Button>
        </div>
      </Show>
    </Portal>
  );
}
