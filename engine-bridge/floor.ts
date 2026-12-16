import { provideHall, type HallApi } from "./hall.ts";
import { createFloorLayer } from "./live-floor.ts";
import { libraryEndpoint, parseTileId, tileUrl } from "./tiles.ts";
import { validMaterial, type Texture } from "./index.ts";

// Only the registered floor and known asset IDs can be modified by the editor.
export function connectFloor(
  viewport: HTMLElement,
  floor: HTMLElement,
  textures: Texture[],
  publishing: HallApi["publishing"] = null,
  layer = createFloorLayer(floor),
  loadedSource?: (name: string) => string | undefined,
) {
  const api: HallApi = {
    textures,
    objects: [{ id: "floor", label: "Floor" }],
    publishing,
    rectOf() {
      const r = floor.getBoundingClientRect();
      return r.width &&
        r.height &&
        r.bottom > 0 &&
        r.top < innerHeight &&
        r.right > 0 &&
        r.left < innerWidth
        ? r
        : null;
    },
    highlight(id) {
      floor.toggleAttribute("data-inspecting", id === "floor");
    },
    focusGame() {
      viewport.focus({ preventScroll: true });
    },
    clear: layer.clearLocal,
    async apply(material) {
      if (!validMaterial(material)) return false;
      const { name } = material;
      const id = name.startsWith("tile:") ? name.slice(5) : "";
      const src =
        loadedSource?.(name) ??
        (parseTileId(id)
          ? tileUrl(id)
          : /^local:\d+-\d+:[0-9a-f]{64}$/.test(name)
            ? libraryEndpoint + "image/" + name.slice(-64)
            : textures.find((item) => item.name === name)?.src);

      return !!src && (await layer.setLocal(src, material)) === true;
    },
  };
  const unregister = provideHall(api);
  return () => {
    unregister();
    api.clear();
    api.highlight(null);
  };
}
