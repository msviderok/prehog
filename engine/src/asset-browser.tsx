/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createMemo, createSignal, For, Show } from "solid-js";
import { Button } from "./components/ui/Button";
import { Plus, Search, Star, Type, X } from "lucide";
import {
  Action,
  Input,
  Section,
  Segments,
  Select,
  ThumbnailRange,
  Toggle,
  icon,
} from "./components/ui/Controls";
import type { LayoutEditor } from "./layout-editor";
import { uploadedName, type Source } from "./logic/placement";
import { SfxComposer } from "./sfx-composer";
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
export function AssetBrowser(props: {
  editor: LayoutEditor;
  sounds?: readonly import("./host").SfxAsset[];
}) {
  const e = props.editor;
  const lib = e.itch() ? e.itchLibrary() : undefined;
  const [sfx, setSfx] = createSignal(false);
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
      if (!c.confirmed) continue;
      data.push({
        id: "uploaded:" + name,
        source: "Uploaded",
        name: c.image,
        src: upload.url,
        info: [upload.width + " × " + upload.height, c.creator, c.license]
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
  return (
    <Section
      id="ins-assets"
      title="Assets"
      change={(open) => {
        if (!open) setSfx(false);
      }}
      action={
        <>
          {lib && (
            <Segments label="Library" value={sfx() ? "SFX" : "Art"}>
              <Button aria-pressed={!sfx() ? "true" : "false"} onClick={() => setSfx(false)}>
                Art
              </Button>
              <Button aria-pressed={sfx() ? "true" : "false"} onClick={() => setSfx(true)}>
                SFX
              </Button>
            </Segments>
          )}
          <Show when={!sfx()}>
            <ThumbnailRange size={size()} change={setSize} />
            <Toggle tip="File names" on={names()} change={setNames}>
              {icon(Type)}
            </Toggle>
          </Show>
        </>
      }
    >
      <Show
        when={sfx()}
        fallback={
          <div class="asset-body" style={{ "--thumb": size() + "px" }}>
            <div class="asset-tools">
              <label class="input">
                {icon(Search)}
                <Input
                  value={query()}
                  aria-label="Search assets"
                  placeholder="Search"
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
              <Segments label="Goes on the" value={e.placement.plane()}>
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
              </Segments>
            </div>
            <div class="rscroll" ref={scroll}>
              <div class="lo-assets">
                <For
                  each={results().slice(0, limit())}
                  fallback={<div class="lo-agroup">Nothing found</div>}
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
                  <div>
                    <strong>{a().name}</strong>
                    <small>{a().info}</small>
                  </div>
                  <Toggle
                    tip="Favorite"
                    on={favorites().includes(a().id)}
                    change={() => setFavorites(toggleFavorite(favorites(), a().id))}
                  >
                    {icon(Star)}
                  </Toggle>
                  <Action
                    data-size="icon-sm"
                    tip="Put it in the middle of the canvas"
                    onClick={() => e.placement.begin(a().image)}
                  >
                    {icon(Plus)}
                  </Action>
                  <Action
                    data-variant="ghost"
                    data-size="icon-sm"
                    tip="Close"
                    onClick={() => setChosen("")}
                  >
                    {icon(X)}
                  </Action>
                </div>
              )}
            </Show>
          </div>
        }
      >
        <SfxComposer sounds={props.sounds ?? []} />
      </Show>
    </Section>
  );
}
