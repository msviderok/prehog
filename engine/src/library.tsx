/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createMemo, createSignal, For, Show, onCleanup } from "solid-js";
import {
  filterAssets,
  toggleFavorite,
  pushRecent,
  matchPacks,
  type Show as Filter,
} from "./logic/library-filter";
import { Button } from "./components/ui/Button";
import { Input, Select, Section, ScrollArea, Segments, icon } from "./components/ui/Controls";
import { Search, Star, Download, Check } from "lucide";
import { request, type Asset, type Pack } from "./library-data";
import {
  fitsCrop,
  libraryEndpoint as endpoint,
  parseTileId,
  tileId,
  tileUrl,
  type Crop,
} from "../../engine-bridge/tiles.ts";
import type { Material, Texture } from "../../engine-bridge";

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

function preference(key: string) {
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

export function createLibrary(options: {
  textures: () => readonly Texture[];
  material: () => Material;
  keep: (name: string) => void;
  preview: (name: string) => void;
  restore: () => void;
  previewed: () => string | undefined;
  error: () => string;
}) {
  const [packs, setPacks] = createSignal<Pack[]>([]);
  const [search, setSearch] = createSignal("");
  const [filter, setFilter] = createSignal("all");
  const [tab, setTab] = createSignal<Filter>("all");
  const [favorites, setFavorites] = preference("favorites");
  const [recent, setRecent] = preference("recent");
  const [tileIds, setTileIds] = createSignal<string[]>([]);
  const committed = () => options.material().name;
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
    for (const texture of options.textures()) {
      const label = texture.name.replace("_", " ").replace(/-(\d+)x\d+\.png$/, " · $1px");
      result.set(texture.name, {
        ...texture,
        original: texture.src,
        label,
        path: texture.name,
        category: category(texture.name),
      });
    }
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

  const selectedAsset = () => assets().get(committed());
  async function useTile(parent: Asset, crop: Crop, signal: AbortSignal) {
    const id = tileId(parent.pack!.id, parent.image!.sha256, crop);
    const assignment = committed();
    const material = options.material();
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
    if (signal.aborted || assignment !== committed() || material !== options.material())
      return true;
    const next = [...new Set([...ids, id])];
    let saved = true;
    try {
      localStorage.setItem(tileStorage, JSON.stringify(next));
    } catch {
      saved = false;
    }
    setTileIds((before) => [...new Set([...before, id])]);
    const name = "tile:" + id;
    options.keep(name);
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
    setFilter(pack.id);
    setTab("all");
    setSearch("");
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
  const items = createMemo(() =>
    filterAssets(
      [...assets().values()],
      { text: search(), show: tab(), pack: filter() },
      favorites(),
      recent(),
    ),
  );
  const results = createMemo(() => matchPacks(listings(), search()));
  let timer: ReturnType<typeof setTimeout>, controller: AbortController | undefined;
  onCleanup(() => {
    clearTimeout(timer);
    controller?.abort();
  });
  function query(text: string) {
    setSearch(text);
    clearTimeout(timer);
    controller?.abort();
    setListings([]);
    setListing(undefined);
    if (text.trim())
      timer = setTimeout(() => {
        controller = new AbortController();
        const { signal } = controller;
        void request<Listing[]>("discover", { tag: tag() }, signal)
          .then((data) => setListings(data))
          .catch((e) => {
            if (!signal.aborted) setError(String(e));
          });
      }, 250);
  }
  const favorite = (name = options.previewed() ?? committed()) =>
    setFavorites(toggleFavorite(favorites(), name));
  const [index, setIndex] = createSignal(0);
  function Library() {
    return (
      <>
        <div class="lhead">
          <label class="input">
            {icon(Search)}
            <Input
              value={search()}
              placeholder="Search textures and itch.io"
              onValueChange={query}
            />
            <kbd>/</kbd>
          </label>
          <div class="lrow">
            <Segments label="Show" value={tab()}>
              <For each={["all", "favorites", "recent"] as const}>
                {(v) => (
                  <Button aria-pressed={tab() === v ? "true" : "false"} onClick={() => setTab(v)}>
                    {v.charAt(0).toUpperCase() + v.slice(1)}
                  </Button>
                )}
              </For>
            </Segments>
            <Select
              label="Filter by pack"
              value={filter()}
              items={["all", ...packs().map((p) => p.id)]}
              name={(v) => packs().find((p) => p.id === v)?.title ?? "All packs"}
              change={setFilter}
            />
          </div>
        </div>
        <ScrollArea class="lscroll">
          <div
            class="grid"
            role="grid"
            aria-label="Floor textures"
            onPointerLeave={options.restore}
          >
            <For each={items()}>
              {(a, i) => (
                <Button
                  class="sw"
                  aria-label={a.label}
                  aria-pressed={committed() === a.name ? "true" : "false"}
                  data-preview={options.previewed() === a.name ? "" : undefined}
                  tabindex={i() === Math.min(index(), items().length - 1) ? 0 : -1}
                  onPointerEnter={() => options.preview(a.name)}
                  onClick={() => options.keep(a.name)}
                  onKeyDown={(e) => {
                    const grid = e.currentTarget.parentElement!,
                      cols = Math.round(grid.clientWidth / 60);
                    const delta: Record<string, number> = {
                      ArrowLeft: -1,
                      ArrowRight: 1,
                      ArrowUp: -cols,
                      ArrowDown: cols,
                    };
                    const d = delta[e.key];
                    if (!d) return;
                    e.preventDefault();
                    const n = i() + d,
                      target = items()[n];
                    if (target) {
                      setIndex(n);
                      (grid.children[n] as HTMLElement).focus();
                      options.preview(target.name);
                    }
                  }}
                >
                  <img
                    src={a.src}
                    alt=""
                    loading="lazy"
                    style={
                      a.pack
                        ? undefined
                        : {
                            "background-size": "0 0",
                            "background-image": "url(" + JSON.stringify(a.src) + ")",
                          }
                    }
                    onLoad={(e) => {
                      if (!a.pack) return;
                      // Chrome caches CSS backgrounds separately from image elements. Warm the
                      // floor's CSS resource when its thumbnail loads, without painting it twice.
                      e.currentTarget.style.backgroundSize = "0 0";
                      e.currentTarget.style.backgroundImage =
                        "url(" + JSON.stringify(a.original) + ")";
                    }}
                  />
                  <span
                    class="fav"
                    role="button"
                    aria-label="Favorite"
                    aria-pressed={favorites().includes(a.name) ? "true" : "false"}
                    onClick={(e) => {
                      e.stopPropagation();
                      favorite(a.name);
                    }}
                  >
                    {icon(Star)}
                  </span>
                </Button>
              )}
            </For>
          </div>
          <Show when={!items().length}>
            <p class="empty">
              {search()
                ? "No local textures match."
                : tab() === "favorites"
                  ? "No favorites yet. Press F on a texture."
                  : "Nothing here yet."}
            </p>
          </Show>
          <Show when={search().trim()}>
            <Section title="itch.io packs" id="itch" count={results().length}>
              <For
                each={results()}
                fallback={<p class="empty">No free packs match “{search()}”.</p>}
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
                            <Button
                              onClick={() => void task("Importing…", () => install(item, file))}
                            >
                              Import
                            </Button>
                          </div>
                        )}
                      </For>
                    </Show>
                  </>
                )}
              </For>
            </Section>
          </Show>
        </ScrollArea>
        <div class="lfoot">
          <span style={{ color: options.error() ? "var(--destructive)" : undefined }}>
            {options.error() ||
              error() ||
              assets().get(options.previewed() ?? committed())?.label ||
              committed()}
          </span>
          <span>{items().length} textures</span>
        </div>
      </>
    );
  }
  const ready = options.textures().length ? Promise.resolve().then(load) : Promise.resolve();
  return {
    Library,
    ready,
    assets,
    selectedAsset,
    favorite,
    favorites,
    remember: (n: string) => setRecent(pushRecent(recent(), n)),
    useTile,
  };
}
