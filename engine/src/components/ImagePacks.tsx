/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createMemo, createSignal, For, Match, Show, Switch } from "solid-js";
import { FileArchive, Folder, FolderOpen, Package, Plus, Search } from "lucide";
import type { LayoutEditor } from "../layout-editor";
import { request, type Asset, type Pack } from "../library-data";
import { scenesWith, type ImageUse } from "../logic/image-use";
import type { Source } from "../logic/placement";
import { createKeeper, filterTree, inPack, packTree, type TreeNode } from "../logic/tree-nodes";
import { createShelf, sameUrl, type Listing, type Upload } from "../pack-shelf";
import { titleCase } from "../scenery";
import { Action, Input, icon } from "./ui/Controls";
import { PackHoverCard } from "./ui/HoverCard";
import { FileTree } from "./ui/Tree";

const TAG = "textures";
type NodeData =
  | {
      kind: "pack";
      url: string;
      cover?: string;
      description?: string;
      /** Set once it is here. */
      id?: string;
      count?: number;
    }
  | { kind: "upload"; url: string; id: number }
  | { kind: "folder" }
  | { kind: "image"; name: string; width: number; height: number };
type Node = TreeNode<NodeData>;

export const itchSource = (asset: Asset): Source => ({
  src: asset.original,
  routeId: "upload",
  name: asset.name,
  width: asset.crop?.size ?? asset.image!.width,
  height: asset.crop?.size ?? asset.image!.height,
  itch: asset,
});

/** Images from itch.io, the same way as sounds: what is here to look through, what is there to get. */
export function ImagePacks(props: { editor: LayoutEditor; active: boolean }) {
  const e = props.editor;
  const library = e.itchLibrary();
  const [expanded, setExpanded] = e.setting<Record<string, string[]>>("itch-open", {});
  const [search, setSearch] = e.setting<string>("itch-search", "");
  const [selected, setSelected] = createSignal<string | null>(null);
  const [looking, setLooking] = createSignal(true);
  function scenesOf(value: string, use: ImageUse) {
    const { pack, path } = inPack(value)!;
    const images = library.packs().find(({ id }) => id === pack)?.images ?? [];
    return scenesWith(use, pack, path, images).map(titleCase);
  }
  const shelf = createShelf<Pack>({
    tag: TAG,
    live: () => true,
    active: () => props.active,
    imported(pack) {
      library.put(pack);
      open("downloaded", `itch:${pack.id}`);
    },
    async remove(value) {
      // Somebody else can have placed it meanwhile.
      const [scene] = scenesOf(value, await e.checkUsedImages());
      if (scene) throw new Error(`Used in: ${scene}`);
      library.put(await request<Pack>("delete", { tag: TAG, ...inPack(value)! }));
    },
    usedIn(value) {
      const use = e.usedImages();
      return use && scenesOf(value, use);
    },
  });
  const { Trash, Offer } = shelf;
  function open(group: string, value: string) {
    const now = expanded()[group] ?? [];
    if (!now.includes(value)) setExpanded({ ...expanded(), [group]: [...now, value] });
  }
  let asked = false;
  createEffect(
    () => props.active,
    (active) => {
      if (!active) return;
      // Without an answer nothing can be deleted.
      void e.checkUsedImages().catch(() => {});
      if (asked) return;
      asked = true;
      request<Listing[]>("discover", { tag: TAG }, shelf.signal)
        .then(shelf.setFeed)
        .catch((err) => {
          asked = false;
          if (!shelf.signal.aborted)
            shelf.setError(err instanceof Error ? err.message : "Could not load the packs.");
        })
        .finally(() => setLooking(false));
    },
  );

  const listings = createMemo(() => new Map(shelf.feed().map((one) => [sameUrl(one.url), one])));
  const keepDownloaded = createKeeper<NodeData>();
  const keepAvailable = createKeeper<NodeData>();
  const downloaded = createMemo(() =>
    keepDownloaded(
      library.packs().map((pack): Node => {
        const listing = listings().get(sameUrl(pack.source));
        return {
          value: `itch:${pack.id}`,
          label: pack.title,
          data: {
            kind: "pack",
            id: pack.id,
            url: pack.source ?? "",
            count: pack.images.length,
            cover: listing?.cover || undefined,
            description: listing?.description || undefined,
          },
          children: packTree<NodeData, Pack["images"][number]>(
            pack.id,
            pack.images,
            ({ sha256, width, height }) => ({
              kind: "image",
              name: `local:${pack.id}:${sha256}`,
              width,
              height,
            }),
            { kind: "folder" },
          ),
        };
      }),
    ),
  );
  const available = createMemo(() => {
    const here = new Set(library.packs().map((pack) => sameUrl(pack.source)));
    return keepAvailable(
      shelf
        .feed()
        .filter(({ url }) => !here.has(sameUrl(url)))
        .map((item): Node => {
          const files = shelf.uploads()[item.url] ?? [];
          return {
            value: `feed:${item.url}`,
            label: item.title,
            data: {
              kind: "pack",
              url: item.url,
              cover: item.cover || undefined,
              description: item.description || undefined,
            },
            // With only one there is nothing to choose.
            children:
              files.length > 1
                ? files.map((file) => ({
                    value: `feed:${item.url}#${file.id}`,
                    label: file.filename,
                    data: { kind: "upload" as const, url: item.url, id: file.id },
                  }))
                : undefined,
          };
        }),
    );
  });
  const words = ({ label, data }: Node) =>
    label + " " + (data?.kind === "pack" ? (data.description ?? "") : "");
  const groups = createMemo(() => {
    const query = search().trim().toLowerCase();
    return [
      { id: "downloaded", label: "Downloaded", nodes: filterTree(downloaded(), query, words) },
      { id: "available", label: "Available", nodes: filterTree(available(), query, words) },
    ].filter(({ nodes }) => nodes.length);
  });
  const upload = (data: { url: string; id: number }): Upload | undefined =>
    shelf.uploads()[data.url]?.find(({ id }) => id === data.id);
  const image = (node: Node | undefined) =>
    node?.data?.kind === "image" ? library.assets().get(node.data.name) : undefined;
  /** Gets it, or shows the files if there are several. */
  async function start(value: string, url: string) {
    const files = await shelf.files(url).catch(() => []);
    if (files.length > 1) open("available", value);
    else void shelf.download(url);
  }
  function place(node: Node, event?: PointerEvent) {
    const asset = image(node);
    if (asset) e.placement.begin(itchSource(asset), event);
  }

  return (
    <div class="packs">
      <div class="section-tools">
        <label class="input">
          {icon(Search)}
          <Input
            value={search()}
            aria-label="Search itch.io packs"
            placeholder="Search packs and files"
            onValueChange={(value) => setSearch(value)}
          />
        </label>
      </div>
      <Show when={shelf.error()}>
        <div role="alert" class="sfx-error">
          {shelf.error()}
        </div>
      </Show>
      <div class="rscroll sfx-groups">
        <For
          each={groups()}
          keyed={(group) => group.id}
          fallback={<div class="empty">{looking() ? "Loading…" : "No matching packs"}</div>}
        >
          {(group) => (
            <div class="sfx-group">
              <div class="sfx-group-label">
                <span>{group().label}</span>
                <span class="badge">{group().nodes.length}</span>
              </div>
              <FileTree<NodeData>
                label={group().label}
                nodes={group().nodes}
                value={selected()}
                onValueChange={setSelected}
                expanded={expanded()[group().id] ?? []}
                onExpandedChange={(next) => setExpanded({ ...expanded(), [group().id]: next })}
                rowProps={(node) =>
                  node.data?.kind === "image"
                    ? {
                        "data-drag": "",
                        onPointerDown: (event: PointerEvent) => {
                          if (event.button === 0 && !(event.target as Element).closest("button"))
                            place(node, event);
                        },
                        onDblClick: (event: MouseEvent) => {
                          if (!(event.target as Element).closest("button")) place(node);
                        },
                      }
                    : {}
                }
                renderIcon={(node, open) => (
                  <Switch fallback={icon(open ? FolderOpen : Folder)}>
                    <Match when={image(node)}>
                      {(asset) => (
                        <img class="tree-thumb" src={asset().src} alt="" draggable="false" />
                      )}
                    </Match>
                    <Match when={node.data?.kind === "upload"}>{icon(FileArchive)}</Match>
                    <Match when={node.data?.kind === "pack" ? node.data : undefined}>
                      {(pack) => (
                        <Show when={pack().cover} fallback={icon(Package)}>
                          {(cover) => (
                            <img class="tree-thumb" src={cover()} alt="" loading="lazy" />
                          )}
                        </Show>
                      )}
                    </Match>
                  </Switch>
                )}
                renderLabel={(node) => (
                  <Switch
                    fallback={
                      <span class="tree-name" title={node.label}>
                        {node.label}
                      </span>
                    }
                  >
                    <Match when={node.data?.kind === "pack" ? node.data : undefined}>
                      {(pack) => (
                        <PackHoverCard
                          title={node.label}
                          cover={pack().cover}
                          description={pack().description}
                          source={pack().url || undefined}
                          license={pack().id && shelf.license(pack().id!)}
                          onOpenChange={(open) => {
                            if (!open) return;
                            if (pack().id) shelf.lookLicense(pack().id!);
                            else shelf.look(pack().url);
                          }}
                        >
                          {node.label}
                        </PackHoverCard>
                      )}
                    </Match>
                    <Match when={image(node)}>
                      {(asset) => (
                        <PackHoverCard
                          title={node.label}
                          cover={asset().original}
                          pixels
                          description={`${asset().image!.width} × ${asset().image!.height}`}
                        >
                          {node.short ? "…" + node.short : node.label}
                        </PackHoverCard>
                      )}
                    </Match>
                  </Switch>
                )}
                renderMeta={(node) => (
                  <Switch>
                    <Match when={node.data?.kind === "pack" ? node.data : undefined}>
                      {(pack) => (
                        <Show
                          when={pack().id}
                          fallback={
                            <Show
                              when={!node.children}
                              fallback={
                                <span class="sfx-meta">
                                  <span class="sfx-num">{node.children?.length} files</span>
                                </span>
                              }
                            >
                              <Offer
                                label={node.label}
                                url={pack().url}
                                start={() => void start(node.value, pack().url)}
                              />
                            </Show>
                          }
                        >
                          <span class="sfx-meta">
                            <span class="sfx-num">{pack().count}</span>
                            <Trash value={node.value} label={node.label} />
                          </span>
                        </Show>
                      )}
                    </Match>
                    <Match when={node.data?.kind === "upload" ? node.data : undefined}>
                      {(data) => (
                        <Offer label={node.label} url={data().url} upload={upload(data())} />
                      )}
                    </Match>
                    <Match when={node.data?.kind === "folder"}>
                      <span class="sfx-meta">
                        <Trash value={node.value} label={node.label} />
                      </span>
                    </Match>
                    <Match when={node.data?.kind === "image" ? node.data : undefined}>
                      {(data) => (
                        <span class="sfx-meta">
                          <span class="sfx-num">
                            {data().width}×{data().height}
                          </span>
                          <Action
                            class="button sfx-add"
                            data-variant="ghost"
                            data-size="icon-sm"
                            tip="Put it in the middle of the canvas"
                            aria-label={`Place ${node.label}`}
                            onClick={(event: MouseEvent) => {
                              event.stopPropagation();
                              place(node);
                            }}
                          >
                            {icon(Plus)}
                          </Action>
                          <Trash value={node.value} label={node.label} />
                        </span>
                      )}
                    </Match>
                  </Switch>
                )}
              />
            </div>
          )}
        </For>
      </div>
    </div>
  );
}
