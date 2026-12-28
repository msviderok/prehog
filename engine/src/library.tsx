import { createMemo, createSignal } from "solid-js";
import { request, type Asset, type Pack } from "./library-data";
import {
  fitsCrop,
  libraryEndpoint as endpoint,
  parseTileId,
  tileId,
  tileUrl,
  type Crop,
} from "../library-tiles.ts";

const tileStorage = "prehog.library.tiles.v1";
const tileLimit = 256;

function savedTiles() {
  try {
    const items = JSON.parse(localStorage.getItem(tileStorage) ?? "[]");
    if (Array.isArray(items))
      return [
        ...new Set(
          items
            .slice(0, tileLimit)
            .filter((id): id is string => typeof id === "string" && !!parseTileId(id)),
        ),
      ];
  } catch {}
  return [] as string[];
}

function category(path: string) {
  return (
    path
      .match(/wood|stone|tile|brick|plaster|grass|dirt|metal|sand|water|ground|floor/i)?.[0]
      ?.toLowerCase() ?? "other"
  );
}

export function createLibrary() {
  const [packs, setPacks] = createSignal<Pack[]>([]);
  const [tileIds, setTileIds] = createSignal<string[]>([]);
  const [selected, select] = createSignal<string>();
  async function load() {
    setPacks(await request<Pack[]>("catalog"));
    // The registry is server-local. Restore only tiles with a still-indexed parent.
    for (const id of savedTiles()) {
      try {
        await request("register-tile", { id });
        setTileIds((before) =>
          before.includes(id) || before.length >= tileLimit ? before : [...before, id],
        );
      } catch {}
    }
  }
  const assets = createMemo(() => {
    const result = new Map<string, Asset>();
    for (const pack of packs())
      for (const img of pack.images) {
        const name = "local:" + pack.id + ":" + img.sha256;

        const file = img.file
          .split("/")
          .pop()!
          .replace(/\.[^.]+$/, "")
          .replace(/-\d+x\d+$/, "")
          .replaceAll("_", " ");
        result.set(name, {
          name,
          src: endpoint + "thumb/" + img.sha256,
          original: endpoint + "image/" + img.sha256,
          pack,
          image: img,
          path: img.file,
          label: file + " · " + img.width + "×" + img.height,
          category: category(img.file),
        });
      }
    for (const id of tileIds()) {
      const parsed = parseTileId(id)!;
      const parent = result.get("local:" + parsed.pack + ":" + parsed.hash);
      if (!parent?.image || !fitsCrop(parsed.crop, parent.image.width, parent.image.height))
        continue;
      const { x, y, size } = parsed.crop;
      const name = "tile:" + id;
      const src = tileUrl(id);
      result.set(name, {
        ...parent,
        name,
        src,
        original: src,
        crop: parsed.crop,
        label: parent.label + ` · Crop ${size} × ${size} at ${x}, ${y}`,
      });
    }
    return result;
  });

  const selectedAsset = () => assets().get(selected() ?? "");
  const parentAsset = (asset: Asset) =>
    asset.crop ? assets().get("local:" + asset.pack!.id + ":" + asset.image!.sha256) : asset;
  async function useTile(parent: Asset, crop: Crop, signal: AbortSignal) {
    const id = tileId(parent.pack!.id, parent.image!.sha256, crop);
    const ids = [...new Set([...tileIds(), ...savedTiles()])];
    if (!ids.includes(id) && ids.length >= tileLimit) throw new Error("Local tile library is full");
    const rendered = new Image();
    try {
      await request("register-tile", { id }, signal);
      rendered.src = tileUrl(id);
      await rendered.decode();
    } catch {
      throw new Error("Image unavailable");
    }
    if (signal.aborted) return true;
    const next = [...new Set([...ids, id])];
    let saved = true;
    try {
      localStorage.setItem(tileStorage, JSON.stringify(next));
    } catch {
      saved = false;
    }
    setTileIds((before) => [...new Set([...before, id])]);
    const name = "tile:" + id;
    select(name);
    return saved;
  }
  queueMicrotask(() => void load().catch(() => {}));
  return {
    packs,
    /** A pack as it is now. Without images it is gone. */
    put: (pack: Pack) =>
      setPacks((all) =>
        !pack.images.length
          ? all.filter(({ id }) => id !== pack.id)
          : all.some(({ id }) => id === pack.id)
            ? all.map((old) => (old.id === pack.id ? pack : old))
            : [pack, ...all],
      ),
    assets,
    select,
    selectedAsset,
    parentAsset,
    useTile,
  };
}
