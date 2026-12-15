import { validMaterial, type Material, type Texture } from "./index.ts";
import { isUploadUrl, type PublishedFloor, type Settings } from "./publishing.ts";

type Surface = { src: string; settings: Settings };

export function publishedSurface(view: PublishedFloor | null, textures: Texture[]): Surface | null {
  if (!view || !validMaterial({ ...view.settings, name: "" })) return null;
  const asset = view.asset;
  const src = asset.kind === "bundled"
    ? textures.find((item) => item.name === asset.name)?.src
    : isUploadUrl(asset.url) ? asset.url : undefined;
  return src ? { src, settings: view.settings } : null;
}

export function createFloorLayer(floor: HTMLElement, decode = decodeImage) {
  let live: Surface | null = null;
  let local: Surface | null = null;
  let liveRequest = 0;
  let localRequest = 0;
  let decodingLocal = false;
  let disposed = false;

  function draw() {
    const surface = local ?? live;
    if (!surface) {
      for (const key of ["--pp-img-wood", "--floor-tile", "--floor-opacity", "--floor-hue"]) {
        floor.style.removeProperty(key);
      }
      return;
    }
    const { src, settings: { tile, opacity, hue } } = surface;
    floor.style.setProperty("--pp-img-wood", 'url("' + src + '")');
    floor.style.setProperty("--floor-tile", tile + "px");
    floor.style.setProperty("--floor-opacity", String(opacity / 100));
    floor.style.setProperty("--floor-hue", hue + "deg");
  }

  async function setLive(surface: Surface | null) {
    const request = ++liveRequest;
    let next = surface;
    try {
      if (next && live?.src !== next.src && local?.src !== next.src) await decode(next.src);
    } catch {
      next = null;
    }
    if (disposed || request !== liveRequest) return;
    live = next;
    if (!decodingLocal) draw();
  }

  async function setLocal(src: string, settings: Material) {
    const request = ++localRequest;
    decodingLocal = true;
    try {
      if (local?.src !== src && live?.src !== src) await decode(src);
    } catch {
      if (disposed || request !== localRequest) return;
      decodingLocal = false;
      draw();
      return false;
    }
    if (disposed || request !== localRequest) return;
    decodingLocal = false;
    local = { src, settings };
    draw();
    return true;
  }

  function clearLocal() {
    ++localRequest;
    decodingLocal = false;
    local = null;
    draw();
  }

  function dispose() {
    disposed = true;
    ++liveRequest;
    live = null;
    clearLocal();
  }

  return { setLive, setLocal, clearLocal, dispose };
}

function decodeImage(src: string) {
  const image = new Image();
  image.src = src;
  return image.decode();
}
