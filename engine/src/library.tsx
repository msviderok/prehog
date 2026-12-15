import { createMemo, createSignal, flush, For, onCleanup, Show } from "solid-js";
import { Button } from "./components/ui/Button";
import { Field, Filter } from "./components/ui/Field";
import type { Texture } from "../../engine-bridge";
import { adjacentItem, scrollToItem } from "./library-geometry";
import { VirtualLibrary } from "./virtual-library";
import { AssetDetail } from "./asset-detail";
import { sourceLink } from "./credits";
import { request, type Asset, type Pack } from "./library-data";
import { fitsCrop, libraryEndpoint as endpoint, parseTileId, tileId, tileUrl, type Crop } from "../../engine-bridge/tiles.ts";
import type { Material } from "../../engine-bridge";

type Listing = { url: string; title: string; cover: string };
type Upload = { id: number; filename: string; size: number };
const marketCardPitch = 98;
const tileStorage = "prehog.library.tiles.v1";
const tileLimit = 256;

function savedTiles() {
  try {
    const items = JSON.parse(localStorage.getItem(tileStorage) ?? "[]");
    if (Array.isArray(items)) return [...new Set(items.slice(0, tileLimit).filter(
      (id): id is string => typeof id === "string" && !!parseTileId(id),
    ))];
  } catch {}
  return [] as string[];
}

function preference<T>(key: string, fallback: T) {
  const storageKey = "prehog.library." + key;
  let initial = fallback;
  try {
    initial = JSON.parse(localStorage.getItem(storageKey) ?? "null") ?? fallback;
  } catch {}
  const [read, write] = createSignal<T>(() => initial);
  return [
    read,
    (value: T) => {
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
  textures: () => Texture[];
  selected: () => string;
  material: () => Material;
  desktop: () => boolean;
  previewed: () => string | undefined;
  preview: (name: string) => void;
  keep: (name: string) => void;
  restore: () => void;
}) {
  const [packs, setPacks] = createSignal<Pack[]>([]);
  const [tab, setTab] = createSignal("Library");
  const [search, setSearch] = createSignal("");
  const [filter, setFilter] = createSignal("Materials");
  const [favorites, setFavorites] = preference<string[]>("favorites", []);
  const [recent, setRecent] = preference<string[]>("recent", []);
  const [tags, setTags] = preference<Record<string, string>>("tags", {});
  const [details, setDetails] = createSignal(false);
  const [picked, setPicked] = createSignal("");
  const [tileIds, setTileIds] = createSignal<string[]>([]);
  const [detailId, setDetailId] = createSignal("");
  const committed = () => options.textures().length ? options.selected() : picked();
  const [loading, setLoading] = createSignal("");
  const [error, setError] = createSignal("");
  const [listings, setListings] = createSignal<Listing[]>([]);
  const [listing, setListing] = createSignal<Listing>();
  const [uploads, setUploads] = createSignal<Upload[]>([]);
  const [tag, setTag] = createSignal("textures");
  const [notice, setNotice] = createSignal("");
  let loaded = false;

  async function task(message: string, run: () => Promise<void>) {
    if (loading()) return;
    setLoading(message);
    setError("");
    setNotice("");
    try {
      await run();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading("");
    }
  }
  function load() {
    if (!loaded)
      void task("Opening local library…", async () => {
        setPacks(await request<Pack[]>("catalog"));
        loaded = true;
        // The registry is server-local. Restore only tiles with a still-indexed parent.
        const saved = savedTiles();
        void (async () => {
          for (const id of saved) {
            try {
              await request("register-tile", { id });
              setTileIds((before) => before.includes(id) || before.length >= tileLimit ? before : [...before, id]);
            } catch {}
          }
        })();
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
      if (!parent?.image || !fitsCrop(parsed.crop, parent.image.width, parent.image.height)) continue;
      const { x, y, size } = parsed.crop;
      const name = "tile:" + id;
      const src = tileUrl(id);
      result.set(name, {
        ...parent, name, src, original: src, crop: parsed.crop,
        label: parent.label + ` · Crop ${size} × ${size} at ${x}, ${y}`,
      });
    }
    return result;
  });

  const selectedAsset = () => assets().get(committed());
  const openDetail = () => options.desktop() ? assets().get(detailId()) : undefined;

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
    if (signal.aborted || assignment !== committed() || material !== options.material()) return true;
    const next = [...new Set([...ids, id])];
    let saved = true;
    try {
      localStorage.setItem(tileStorage, JSON.stringify(next));
    } catch {
      saved = false;
    }
    setTileIds((before) => [...new Set([...before, id])]);
    const name = "tile:" + id;
    remember(name);
    if (options.textures().length) options.keep(name);
    else setPicked(name);
    return saved;
  }
  const items = createMemo(() => {
    const all = assets();
    const values =
      tab() === "Recent"
        ? recent()
            .map((id) => all.get(id))
            .filter((a): a is Asset => !!a)
        : [...all.values()];
    const words = search().trim().toLowerCase().split(/\s+/);
    return values.filter((a) => {
      if (tab() === "Favorites" && !favorites().includes(a.name)) return false;
      if (tab() === "Library") {
        const key = filter();
        if (
          key === "Materials" &&
          a.pack &&
          (/sprite[-_ ]?sheet|\bvfx\b/i.test(a.path + " " + a.pack.title) ||
            (a.category === "other" && !/texture|material|tileset/i.test(a.pack.title)))
        )
          return false;
        if (key === "Bundled" && a.pack) return false;
        if (key.startsWith("pack:") && a.pack?.id !== key.slice(5)) return false;
        if (key.startsWith("tag:") && a.category !== key.slice(4)) return false;
      }
      const text = [a.path, a.label, a.pack?.title, a.pack?.creator, tags()[a.name]]
        .join(" ")
        .toLowerCase();
      return words.every((word) => text.includes(word));
    });
  });
  const active = () =>
    assets().get(
      options.previewed() ?? (options.textures().length ? options.selected() : picked()),
    );
  function remember(id: string) {
    if (tab() !== "Recent" && recent()[0] !== id)
      setRecent([id, ...recent().filter((item) => item !== id)].slice(0, 48));
  }
  function preview(asset: Asset) {
    remember(asset.name);
    if (options.textures().length) options.preview(asset.name);
  }
  function choose(asset: Asset) {
    remember(asset.name);
    if (options.textures().length) options.keep(asset.name);
    else setPicked(asset.name);
  }
  function favorite(id: string) {
    setFavorites(
      favorites().includes(id) ? favorites().filter((item) => item !== id) : [id, ...favorites()],
    );
  }
  function changeTab(next: string) {
    options.restore();
    setTab(next);
    setSearch("");
    setDetails(false);
    setNotice("");
    setError("");
    if (next === "itch.io" && !listings().length) discover(tag());
    if (next === "Library" && !loaded) load();
  }
  function discover(value: string) {
    setTag(value);
    setListing(undefined);
    setSearch("");
    setListings([]);
    void task("Finding free packs…", async () => {
      setListings(await request<Listing[]>("discover", { tag: value }));
    });
  }
  async function install(item: Listing, upload: Upload) {
    const existing = packs().find((pack) => pack.uploadId === upload.id);
    setLoading("Downloading and indexing " + upload.filename + "…");
    const pack =
      existing ??
      (await request<Pack>("import", { url: item.url, tag: tag(), upload: String(upload.id) }));
    setPacks((previous) => [pack, ...previous.filter((p) => p.id !== pack.id)]);
    setListing(undefined);
    setFilter("pack:" + pack.id);
    changeTab("Library");
    setNotice(pack.images.length + " images · " + pack.title);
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
  const results = createMemo(() =>
    listings().filter((item) => item.title.toLowerCase().includes(search().toLowerCase())),
  );
  function Market() {
    return (
      <div class="market">
        <Show
          when={!listing()}
          fallback={
            <>
              <Button disabled={!!loading()} onClick={() => setListing(undefined)}>
                ← All packs
              </Button>
              <strong>{listing()?.title}</strong>
              <p>Choose one file to import.</p>
              <For each={uploads()}>
                {(upload) => (
                  <Button
                    disabled={!!loading()}
                    onClick={() => void task("Importing…", () => install(listing()!, upload))}
                  >
                    {upload.filename} · {(upload.size / 1048576).toFixed(1)} MB
                  </Button>
                )}
              </For>
            </>
          }
        >
          <div role="group" aria-label="itch.io category">
            {["textures", "tileset", "pixel-art"].map((value) => (
              <Button
                disabled={!!loading()}
                aria-pressed={tag() === value ? "true" : "false"}
                onClick={() => discover(value)}
              >
                {value}
              </Button>
            ))}
          </div>
          <Show when={results().length} fallback={<Show when={!loading()}><p>No packs found.</p></Show>}>
            <div class="market-results">
              <VirtualLibrary count={results().length} reset={search()} cardPitch={marketCardPitch}>
                {(index, style) => (
                  <div class="pack" data-library-index={index} style={style()}>
                    <img loading="lazy" referrerpolicy="no-referrer" src={results()[index]?.cover} alt="" />
                    <div>
                      <a target="_blank" rel="noopener noreferrer" href={results()[index]?.url} title={results()[index]?.title}>
                        {results()[index]?.title} ↗
                      </a>
                      <Button disabled={!!loading()} onClick={() => importPack(results()[index]!)}>
                        Import
                      </Button>
                    </div>
                  </div>
                )}
              </VirtualLibrary>
            </div>
          </Show>
        </Show>
      </div>
    );
  }
  function navigate(event: KeyboardEvent) {
    const grid = event.currentTarget as HTMLElement;
    const count = items().length;
    if (!count) return;
    const columns = Number(grid.dataset.columns);
    const pitch = Number(grid.dataset.pitch);
    const index = Number((event.target as HTMLElement).dataset.libraryIndex ?? Math.floor(grid.scrollTop / pitch) * columns);
    const next = adjacentItem(event.key, index, columns, count);
    if (next === undefined) return;
    event.preventDefault();
    grid.scrollTop = scrollToItem(next, columns, pitch, grid.scrollTop, grid.clientHeight);
    grid.dispatchEvent(new Event("scroll"));
    flush();
    const button = grid.querySelector<HTMLButtonElement>(`[data-library-index="${next}"]`);
    if (!button) return;
    button.focus({ preventScroll: true });
    preview(items()[next]!);
  }
  const filters = createMemo(() => [
    { label: "Floor materials", value: "Materials" },
    { label: "All images", value: "All" },
    ...(options.textures().length ? [{ label: "Bundled textures", value: "Bundled" }] : []),
    ...packs().map((p) => ({ label: p.title + " · " + p.filename, value: "pack:" + p.id })),
    ...Array.from(new Set([...assets().values()].map((a) => a.category)))
      .sort()
      .map((tag) => ({ label: tag[0]!.toUpperCase() + tag.slice(1), value: "tag:" + tag })),
  ]);
  let detailTrigger: HTMLButtonElement | undefined;
  function closeDetail() {
    if (!openDetail()) return false;
    setDetailId("");
    queueMicrotask(() => detailTrigger?.focus());
    return true;
  }

  let browserVersion = 0;
  function Browser() {
    const version = ++browserVersion;
    onCleanup(() => queueMicrotask(() => {
      if (version !== browserVersion) return;
      setDetailId("");
      detailTrigger = undefined;
    }));
    const [hovered, setHovered] = createSignal<string>();
    const [focused, setFocused] = createSignal<string>();
    const image = createMemo(() => {
      const results = items();
      const candidate = hovered() ?? focused();
      const current = options.textures().length ? options.selected() : picked();
      return results.find((asset) => asset.name === candidate)
        ?? results.find((asset) => asset.name === current)
        ?? results[0];
    });
    queueMicrotask(load);
    return (
      <div class="library-region">
      <div class="library" inert={!!openDetail()} data-detail-open={openDetail() ? "" : undefined}>
        <div role="group" aria-label="Asset source" class="sources">
          {["Library", "Favorites", "Recent", "itch.io"].map((key) => (
            <Button
              disabled={!!loading()}
              aria-pressed={tab() === key ? "true" : "false"}
              onClick={() => changeTab(key)}
            >
              {key}
            </Button>
          ))}
        </div>
        <Show when={tab() !== "itch.io" || !listing()}>
          <Field
            label={tab() === "itch.io" ? "Search free packs" : "Search materials or tags"}
            value={search()}
            change={setSearch}
          />
        </Show>
        <Show when={error() || loading() || notice()}>
          <p role="status">{error() || loading() || notice()}</p>
        </Show>
        <Show when={tab() !== "itch.io"} fallback={<Market />}>
          <Show when={tab() === "Library"}>
            <div class="filters">
              <Filter
                label="Filter materials"
                value={filter()}
                options={filters()}
                change={(key) => {
                  setFilter(key);
                  setNotice("");
                }}
              />
              <span>{items().length}</span>
            </div>
          </Show>
          <div class="library-browser">
            <VirtualLibrary
              count={items().length}
              reset={JSON.stringify([tab(), search(), filter()])}
              swatches={{
                role: "group",
                "aria-label": "Floor textures",
                onKeyDown: navigate,
                onPointerLeave: () => {
                  setHovered(undefined);
                  options.restore();
                },
                onFocusOut: (event) => {
                  const grid = event.currentTarget;
                  if (!grid.contains(event.relatedTarget as Node | null) || event.relatedTarget === grid) {
                    setFocused(undefined);
                    options.restore();
                  }
                },
              }}
            >
              {(index, style, firstVisible) => {
                const asset = () => items()[index]!;
                return (
                  <Button
                    title={asset().path}
                    data-library-index={index}
                    style={style()}
                    aria-label={asset().label}
                    aria-pressed={
                      options.selected() === asset().name || picked() === asset().name ? "true" : "false"
                    }
                    tabindex={asset().name === focused() || (!focused() && index === firstVisible()) ? 0 : -1}
                    data-preview={options.previewed() === asset().name}
                    onFocus={() => {
                      setHovered(undefined);
                      setFocused(asset().name);
                    }}
                    onPointerEnter={(event) => {
                      if (event.pointerType !== "touch") {
                        setHovered(asset().name);
                        preview(asset());
                      }
                    }}
                    onClick={() => {
                      setHovered(undefined);
                      choose(asset());
                    }}
                  >
                    <img src={asset().src} alt="" draggable={false} loading="lazy" />
                  </Button>
                );
              }}
            </VirtualLibrary>
            <figure class="library-preview">
              <Show when={image()} keyed fallback={<p>No matching assets.</p>}>
                {(asset) => {
                  const [failed, setFailed] = createSignal(false);
                  return (
                    <Show when={!failed()} fallback={<p>Preview unavailable</p>}>
                      <img src={asset.original} alt={asset.label} onError={() => setFailed(true)} />
                    </Show>
                  );
                }}
              </Show>
            </figure>
          </div>
          <div class="library-row">
            <Button
              disabled={!active()}
              title="Favorite selected asset"
              aria-label="Favorite selected asset"
              aria-pressed={favorites().includes(active()?.name ?? "") ? "true" : "false"}
              onClick={() => favorite(active()!.name)}
            >
              ★
            </Button>
            <Button disabled={!active()} onClick={() => setDetails(!details())}>
              Details
            </Button>
          </div>
          <Show when={details() && active()}>
            {(asset) => (
              <div class="asset-info">
                <strong>{asset().path}</strong>
                <Show when={sourceLink(asset().pack?.source)}>
                  {(url) => (
                    <a href={url()} target="_blank" rel="noopener noreferrer">
                      {asset().pack?.creator} · {asset().pack?.title} ↗
                    </a>
                  )}
                </Show>
                <Show when={options.desktop() && selectedAsset()?.pack}>
                  <Button ref={(element) => { detailTrigger = element as HTMLButtonElement; }}
                    onClick={() => {
                      options.restore();
                      setDetailId(committed());
                    }}>Tiles &amp; credits</Button>
                </Show>
                <Field
                  label="Custom tags"
                  value={tags()[asset().name] ?? ""}
                  change={(v) => setTags({ ...tags(), [asset().name]: v })}
                />
              </div>
            )}
          </Show>
        </Show>
      </div>
      <Show when={openDetail()?.name} keyed>
        {(name) => {
          const asset = assets().get(name)!;
          const parent = assets().get("local:" + asset.pack!.id + ":" + asset.image!.sha256)!;
          return <AssetDetail asset={asset} parent={parent} assigned={selectedAsset()}
            material={options.textures().length ? options.material() : undefined}
            back={closeDetail} useTile={useTile} />;
        }}
      </Show>
      </div>
    );
  }
  return { Browser, active, asset: (name: string) => assets().get(name), tab, openDetail,
    closeDetail,
  };
}
