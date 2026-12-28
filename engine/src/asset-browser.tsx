/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { Plus, Search, X } from "lucide";
import { Button } from "./components/ui/Button";
import { Action, Input, ThumbnailRange, icon } from "./components/ui/Controls";
import { Section } from "./components/ui/Section";
import { itchSource } from "./components/ImagePacks";
import type { LayoutEditor } from "./layout-editor";
import { uploadedName, type Source } from "./logic/placement";

type Entry = { id: string; name: string; src: string; info: string; image: Source };
/** So many more are drawn each time the end of the list comes near. */
const page = 96;

/** Every image there is, to drag onto the canvas. */
export function Library(props: { editor: LayoutEditor }) {
  const e = props.editor;
  const lib = e.itch() ? e.itchLibrary() : undefined;
  const [size, setSize] = e.setting<number>("thumb", 64);
  const [search, setSearch] = e.setting<string>("asset-search", "");
  const open = e.setting<boolean>("assets-library", true);
  const [chosen, setChosen] = createSignal("");
  const [limit, setLimit] = createSignal(page);
  const entries = createMemo(() => {
    const data: Entry[] = e.host.images().map((image) => ({
      id: image.routeId + "/" + image.name,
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
    for (const asset of lib?.assets().values() ?? [])
      if (asset.image)
        data.push({
          id: asset.name,
          name: asset.label,
          src: asset.src,
          info: [asset.pack?.title, asset.pack?.creator].filter(Boolean).join(" · "),
          image: itchSource(asset),
        });
    return data;
  });
  const results = createMemo(() => {
    const text = search().trim().toLowerCase();
    return entries().filter((a) => (a.name + " " + a.info).toLowerCase().includes(text));
  });
  const selected = () => entries().find(({ id }) => id === chosen());
  let scroll!: HTMLDivElement;
  let end!: HTMLDivElement;
  let watcher: IntersectionObserver | undefined;
  createEffect(
    () => [limit(), results().length, size()],
    () => {
      watcher ??= new IntersectionObserver(
        (seen) => {
          if (seen.at(-1)!.isIntersecting && limit() < results().length) setLimit(limit() + page);
        },
        { root: scroll, rootMargin: "400px" },
      );
      // Watched anew, it tells again if the end is still near.
      watcher.unobserve(end);
      watcher.observe(end);
    },
  );
  onCleanup(() => watcher?.disconnect());
  return (
    <Section
      name="Library"
      count={results().length}
      state={open}
      actions={<ThumbnailRange size={size()} change={setSize} />}
    >
      <div class="section-tools">
        <label class="input">
          {icon(Search)}
          <Input
            value={search()}
            aria-label="Search the library"
            placeholder="Search"
            onValueChange={(value) => {
              setSearch(value);
              scroll.scrollTop = 0;
              setLimit(page);
              setChosen("");
            }}
          />
        </label>
      </div>
      <div class="rscroll" ref={scroll}>
        <div class="lo-assets" style={{ "--thumb": size() + "px" }}>
          <For
            each={results().slice(0, limit())}
            keyed={(a) => a.id}
            fallback={<div class="empty">Nothing found</div>}
          >
            {(a) => (
              <Button
                class="lo-asset"
                aria-label={a().name}
                aria-pressed={chosen() === a().id ? "true" : "false"}
                title={a().name + " · " + a().info}
                onPointerDown={(ev) => {
                  if (ev.button === 0) e.placement.begin(a().image, ev);
                }}
                onClick={() => setChosen(a().id)}
                onDblClick={() => e.placement.begin(a().image)}
              >
                <img loading="lazy" draggable="false" src={a().src} alt="" />
              </Button>
            )}
          </For>
        </div>
        <div ref={end} />
      </div>
      <Show when={selected()}>
        {(a) => (
          <div class="asset-detail">
            <div>
              <strong>{a().name}</strong>
              <small>{a().info}</small>
            </div>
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
    </Section>
  );
}
