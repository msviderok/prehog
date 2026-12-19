/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createMemo, createSignal, For, Show } from "solid-js";
import { resizeHandle } from "./components/ui/gesture";
import { Button } from "./components/ui/Button";
import { Input, Select, ThumbnailRange } from "./components/ui/Controls";
import type { LayoutEditor } from "./layout-editor";
import { uploadedName, type Source } from "./logic/placement";
import { preference } from "./library";
import { pushRecent, toggleFavorite } from "./logic/library-filter";

type Entry = {
  id: string;
  source: string;
  name: string;
  src: string;
  info: string;
  image: Source;
};
export function AssetBrowser(props: { editor: LayoutEditor }) {
  const e = props.editor;
  const lib = e.itch() ? e.itchLibrary() : undefined;
  const [open, setOpen] = e.setting<boolean>("assets", false);
  const [height, setHeight] = e.setting<number>("height", 320);
  const [size, setSize] = e.setting<number>("thumb", 64);
  const [names, setNames] = e.setting<boolean>("names", false);
  const [favorites, setFavorites] = preference("favorites");
  const [recent, setRecent] = preference("recent");
  const [source, setSource] = createSignal("All");
  const [search, setSearch] = createSignal("");
  const [chosen, setChosen] = createSignal("");
  const [limit, setLimit] = createSignal(96);
  const sources = [
    "All",
    "Scene art",
    "Uploaded",
    ...(lib ? ["itch.io"] : []),
    "Favorites",
    "Recently used",
  ];
  const entries = createMemo(() => {
    const data: Entry[] = e.host.images().map((image) => ({
      id: image.routeId + "/" + image.name,
      source: "Scene art",
      name: image.name,
      src: image.src,
      info: image.width + " × " + image.height + " · Scene art",
      image,
    }));
    for (const { upload, name } of e.uploads()) {
      const c = upload.credit;
      data.push({
        id: "uploaded:" + name,
        source: "Uploaded",
        name: c.image,
        src: upload.url,
        info: [
          upload.width + " × " + upload.height,
          c.creator,
          c.confirmed ? c.license : "Pending review",
        ]
          .filter(Boolean)
          .join(" · "),
        image: {
          src: upload.url,
          routeId: "upload",
          name: uploadedName(upload),
          width: upload.width,
          height: upload.height,
          upload,
        },
      });
    }
    if (lib)
      for (const a of lib.assets().values())
        if (a.image)
          data.push({
            id: a.name,
            source: "itch.io",
            name: a.label,
            src: a.src,
            info: [a.pack?.title, a.pack?.creator].join(" · "),
            image: {
              src: a.original,
              routeId: "upload",
              name: a.name,
              width: a.crop?.size ?? a.image.width,
              height: a.crop?.size ?? a.image.height,
              itch: a,
            },
          });
    return new Map(data.map((item) => [item.id, item]));
  });
  const query = lib?.search ?? search;
  const results = createMemo(() => {
    const all = entries();
    const text = query().trim().toLowerCase();
    const ids =
      source() === "Favorites" ? favorites() : source() === "Recently used" ? recent() : null;
    const list = ids
      ? ids.flatMap((id) => all.get(id) ?? [])
      : Array.from(all.values()).filter((a) => source() === "All" || a.source === source());
    return list.filter((a) => (a.name + " " + a.info).toLowerCase().includes(text));
  });
  const selected = () => entries().get(chosen());
  let scroll!: HTMLDivElement;
  function reset() {
    scroll.scrollTop = 0;
    setLimit(96);
    setChosen("");
    lib?.clear();
  }
  function inspect(a: Entry) {
    setChosen(a.id);
    lib?.select(a.source === "itch.io" ? a.id : undefined);
    setRecent(pushRecent(recent(), a.id));
  }
  const dragHeight = resizeHandle();
  function resize(n: number) {
    setHeight(Math.max(156, Math.round(Math.min(n, innerHeight - 160))));
  }
  return (
    <div
      class="asset-dock"
      data-open={open() ? "true" : "false"}
      style={{ height: open() ? height() + "px" : "auto", "--thumb": size() + "px" }}
    >
      <Show when={open()}>
        <div
          class="dock-grip"
          role="separator"
          tabindex="0"
          aria-label="Resize assets"
          aria-orientation="horizontal"
          aria-valuemin={156}
          aria-valuemax={Math.max(156, innerHeight - 160)}
          aria-valuenow={height()}
          onPointerDown={(ev) => {
            const initial = height();
            const start = ev.currentTarget.parentElement!.offsetHeight + ev.clientY;
            const adjust = (move: PointerEvent) => resize(start - move.clientY);
            dragHeight(ev, adjust, adjust, () => setHeight(initial));
          }}
          onKeyDown={(ev) => {
            if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
              ev.preventDefault();
              resize(height() + (ev.key === "ArrowUp" ? 16 : -16));
            }
          }}
        />
      </Show>
      <div class="dock-head">
        <Button
          class="sect"
          aria-expanded={open() ? "true" : "false"}
          onClick={() => setOpen(!open())}
        >
          {open() ? "▾" : "▸"} Assets
        </Button>
        <Show when={open()}>
          <ThumbnailRange size={size()} change={setSize} />
          <Button
            title="Show filenames"
            aria-pressed={names() ? "true" : "false"}
            onClick={() => setNames(!names())}
          >
            Aa
          </Button>
        </Show>
      </div>
      <div class="asset-body">
        <div class="asset-tools">
          <label class="input">
            <Input
              value={query()}
              aria-label="Search assets"
              placeholder="Search assets"
              onValueChange={(v) => {
                (lib?.query ?? setSearch)(v);
                reset();
              }}
            />
          </label>
          <Select
            label="Asset source"
            items={sources}
            value={source()}
            change={(v) => {
              setSource(v);
              reset();
            }}
          />
        </div>
        <div class="asset-tools placement-plane">
          <span>Place on</span>
          <For each={["floor", "backdrop"] as const}>
            {(plane) => (
              <Button
                aria-pressed={e.placement.plane() === plane ? "true" : "false"}
                onClick={() => e.placement.setPlane(plane)}
              >
                {plane === "floor" ? "Floor" : "Backdrop"}
              </Button>
            )}
          </For>
        </div>
        <div class="rscroll" ref={scroll}>
          <div class="lo-assets">
            <For
              each={results().slice(0, limit())}
              fallback={<div class="lo-agroup">No matching images</div>}
            >
              {(a) => (
                <Button
                  class="lo-asset"
                  aria-label={a.name}
                  aria-pressed={chosen() === a.id ? "true" : "false"}
                  title={a.name + " · " + a.info}
                  onPointerDown={(ev) => {
                    if (ev.button === 0) e.placement.begin(a.image, ev);
                  }}
                  onClick={() => inspect(a)}
                  onDblClick={() => e.placement.begin(a.image)}
                >
                  <img loading="lazy" draggable="false" src={a.src} alt="" />
                  <Show when={names()}>
                    <span>{a.name}</span>
                  </Show>
                </Button>
              )}
            </For>
          </div>
          <Show when={results().length > limit()}>
            <Button onClick={() => setLimit((n) => n + 96)}>
              Show more ({results().length - limit()})
            </Button>
          </Show>
          <Show when={lib && (source() === "All" || source() === "itch.io")}>
            {lib && <lib.Packs />}
          </Show>
        </div>
        <Show when={selected()}>
          {(a) => (
            <div class="asset-detail">
              <strong>{a().name}</strong>
              <small>{a().info}</small>
              <Button
                aria-pressed={favorites().includes(a().id) ? "true" : "false"}
                onClick={() => setFavorites(toggleFavorite(favorites(), a().id))}
              >
                {favorites().includes(a().id) ? "★ Favorited" : "☆ Favorite"}
              </Button>
              <Button onClick={() => e.placement.begin(a().image)}>Add to scene</Button>
              <Button aria-label="Close asset details" onClick={() => setChosen("")}>
                ×
              </Button>
            </div>
          )}
        </Show>
      </div>
    </div>
  );
}
