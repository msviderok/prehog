import { createFloorLayer } from "./live-floor.ts";
import { libraryEndpoint, parseTileId, tileUrl } from "./tiles.ts";
import { validMaterial, type HallEvent, type Texture } from "./index.ts";

// Only the registered floor and known asset IDs can be modified by the editor.
export function connectFloor(
  viewport: HTMLElement,
  floor: HTMLElement,
  textures: Texture[],
  editor: Window,
  layer = createFloorLayer(floor),
  loadedSource?: (name: string) => string | undefined,
) {
  const send = (event: HallEvent) => editor.postMessage(event, location.origin);
  const controller = new AbortController();
  const { signal } = controller;
  function inspect(enabled: boolean) {
    floor.toggleAttribute("data-inspecting", enabled);
  }
  viewport.addEventListener(
    "pointerdown",
    (event) => {
      if (!floor.hasAttribute("data-inspecting") || event.button !== 0) return;
      const rect = floor.getBoundingClientRect();
      if (
        event.clientY < rect.top ||
        event.clientY > rect.bottom ||
        event.clientX < rect.left ||
        event.clientX > rect.right
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      inspect(false);
      send({ type: "floor.selected" });
    },
    { capture: true, signal },
  );

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || viewport.closest(".pp-root")?.querySelector("dialog[open]"))
        return;
      inspect(false);
      send({ type: "floor.escape" });
    },
    { signal },
  );

  window.addEventListener(
    "message",
    async (event) => {
      if (event.source !== editor || event.origin !== location.origin) return;
      const data = event.data;
      if (data?.type === "floor.inspect" && typeof data.enabled === "boolean") {
        inspect(data.enabled);
        return;
      }
      if (data?.type !== "floor.apply" || !validMaterial(data.material)) return;
      const { name } = data.material;
      const id = name.startsWith("tile:") ? name.slice(5) : "";
      const src = loadedSource?.(name) ?? (parseTileId(id) ? tileUrl(id) : /^local:\d+-\d+:[0-9a-f]{64}$/.test(name)
        ? libraryEndpoint + "image/" + name.slice(-64)
        : textures.find((item) => item.name === name)?.src);
      if (!src) return;
      const applied = await layer.setLocal(src, data.material);
      if (signal.aborted) return;
      if (applied === true) send({ type: "floor.applied" });
      if (applied === false) send({ type: "floor.failed", name });
    },
    { signal },
  );
  send({ type: "prehog.hall", ready: true, textures });
  return () => {
    controller.abort();
    layer.clearLocal();
    inspect(false);
    send({ type: "prehog.hall", ready: false });
  };
}
