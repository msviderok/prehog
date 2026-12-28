/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createMemo, createSignal, For, Show, onCleanup } from "solid-js";
import { matchPacks } from "./logic/library-filter";
import { Button } from "./components/ui/Button";
import { icon } from "./components/ui/Controls";
import { Download, Check } from "lucide";
import { request, type Asset, type Pack } from "./library-data";
import {
  fitsCrop,
  libraryEndpoint as endpoint,
  parseTileId,
  tileId,
  tileUrl,
  type Crop,
} from "../library-tiles.ts";

type Listing = { url: string; title: string; cover: string; creator?: string; license?: string };
type Upload = { id: number; filename: string; size: number };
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

export function preference(key: string) {
  const storageKey = "prehog.library." + key;
  let initial: string[] = [];
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (Array.isArray(value) && value.every((n) => typeof n === "string"))
      initial = key === "recent" ? value.slice(0, 24) : value;
  } catch {}
  const [read, write] = createSignal(initial);
  return [
    read,
    (value: string[]) => {
      write(() => value);
      try {
        localStorage.setItem(storageKey, JSON.stringify(value));
      } catch {}
    },
  ] as const;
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
  const [search, setSearch] = createSignal("");
  const [tileIds, setTileIds] = createSignal<string[]>([]);
  const [selected, select] = createSignal<string>();
  const [loading, setLoading] = createSignal("");
  const [error, setError] = createSignal("");
  const [listings, setListings] = createSignal<Listing[]>([]);
  const [listing, setListing] = createSignal<Listing>();
  const [uploads, setUploads] = createSignal<Upload[]>([]);
  const tag = () => "textures";

  async function task(message: string, run: () => Promise<void>) {
    if (loading()) return;
    setLoading(message);
    setError("");
    try {
      await run();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading("");
    }
  }
  function load() {
    return task("Opening local library…", async () => {
      setPacks(await request<Pack[]>("catalog"));

      // The registry is server-local. Restore only tiles with a still-indexed parent.
      const saved = savedTiles();
      for (const id of saved) {
        try {
          await request("register-tile", { id });
          setTileIds((before) =>
            before.includes(id) || before.length >= tileLimit ? before : [...before, id],
          );
        } catch {}
      }
    });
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
  async function install(item: Listing, upload: Upload) {
    const existing = packs().find((pack) => pack.uploadId === upload.id);
    setLoading("Downloading and indexing " + upload.filename + "…");
    const pack =
      existing ??
      (await request<Pack>("import", { url: item.url, tag: tag(), upload: String(upload.id) }));
    setPacks((previous) => [pack, ...previous.filter((p) => p.id !== pack.id)]);
    setListing(undefined);
    query(pack.title);
  }
  function importPack(item: Listing) {
    void task("Checking available files…", async () => {
      const files = await request<Upload[]>("uploads", { tag: tag(), url: item.url });
      if (!files.length) throw new Error("No supported free ZIP or build under 64 MiB.");
      if (files.length === 1) await install(item, files[0]!);
      else {
        setListing(item);
        setUploads(files);
      }
    });
  }
  // Free itch.io packs are browsable before any search; typing only filters them.
  const results = createMemo(() =>
    search().trim() ? matchPacks(listings(), search()) : listings(),
  );
  const [discovering, setDiscovering] = createSignal(false);
  let controller: AbortController | undefined;
  onCleanup(() => controller?.abort());
  function discover() {
    if (discovering() || listings().length) return;
    controller = new AbortController();
    const { signal } = controller;
    setDiscovering(true);
    void request<Listing[]>("discover", { tag: tag() }, signal)
      .then((data) => setListings(data))
      .catch((e) => {
        if (!signal.aborted) setError(String(e));
      })
      .finally(() => setDiscovering(false));
  }
  function query(text: string) {
    setSearch(text);
    setListing(undefined);
  }
  function Packs() {
    return (
      <>
        <Show when={error()}>
          <div role="alert">{error()}</div>
        </Show>
        <div class="itch">
          <div class="sfx-group-label">
            <span>itch.io packs</span>
            <span class="badge">{results().length}</span>
          </div>
          <For
            each={results()}
            fallback={
              <p class="empty">
                {discovering()
                  ? "Loading free itch.io packs…"
                  : search().trim()
                    ? `No free packs match “${search()}”.`
                    : "No free itch.io packs found."}
              </p>
            }
          >
            {(item) => (
              <>
                <div class="pack">
                  <img src={item.cover} alt="" />
                  <div>
                    <b>{item.title}</b>
                    <small>
                      {[item.creator, item.license ?? "license unknown"]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                  <Show
                    when={!packs().some((p) => p.source === item.url)}
                    fallback={<span class="badge">{icon(Check)}Added</span>}
                  >
                    <Button disabled={!!loading()} onClick={() => importPack(item)}>
                      {icon(Download)}
                      {loading() ? "Importing…" : "Import"}
                    </Button>
                  </Show>
                </div>
                <Show when={listing() === item}>
                  <For each={uploads()}>
                    {(file) => (
                      <div class="pack">
                        <span />
                        <b>{file.filename}</b>
                        <Button onClick={() => void task("Importing…", () => install(item, file))}>
                          Import
                        </Button>
                      </div>
                    )}
                  </For>
                </Show>
              </>
            )}
          </For>
        </div>
      </>
    );
  }
  queueMicrotask(() => {
    void load();
    discover();
  });
  return {
    Packs,
    assets,
    query,
    search,
    select,
    selectedAsset,
    parentAsset,
    useTile,
    clear: () => select(undefined),
  };
}
