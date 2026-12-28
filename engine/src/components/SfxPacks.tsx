/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import {
  For,
  Match,
  Show,
  Switch,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
} from "solid-js";
import {
  AudioLines,
  Check,
  Folder,
  FolderOpen,
  Package,
  Play,
  Plus,
  Repeat,
  Search,
  Square,
  X,
} from "lucide";
import { Action, Input, icon } from "./ui/Controls";
import { PackHoverCard } from "./ui/HoverCard";
import { FileTree } from "./ui/Tree";
import { filterTree, inPack, packTree, type TreeNode } from "../logic/tree-nodes";
import { createShelf, formatBytes, sameUrl, type Listing } from "../pack-shelf";
import { request } from "../library-data";
import { prepareSound, type Audition } from "../sfx";
import type { SfxAsset } from "../host";
import type { LayoutEditor } from "../layout-editor";
import type { RecipeClip } from "../logic/sfx-recipe";
import type { Kit } from "../sfx-composer";

type FileEntry = {
  file: string;
  sha256: string;
  size?: number;
  duration?: number;
  sampleRate?: number;
  channels?: "mono" | "stereo";
};
type CatalogPack = {
  id: string;
  title: string;
  source: string;
  creator: string | null;
  sounds: FileEntry[];
};

const SFX_TAG = "sound-effects";

type SfxMeta = {
  url?: string;
  sha256?: string;
  duration: number;
  size?: number;
  format: string;
  rate: string;
  channels: "mono" | "stereo";
  loop?: boolean;
  usedIn?: readonly string[];
  deletable?: boolean;
  /** Where a recipe finds it. */
  source?: RecipeClip["source"];
};

type SfxNodeData =
  | {
      kind: "pack";
      packId: string;
      count?: number;
      totalSize?: number;
      downloaded: boolean;
      sourceUrl?: string;
      cover?: string;
      description?: string;
    }
  | { kind: "folder" }
  | { kind: "sound"; meta: SfxMeta };

type SfxPack = {
  id: string;
  name: string;
  totalSize: number;
  count: number;
  downloaded: boolean;
  nodes: TreeNode<SfxNodeData>[];
};

const sound = (value: string, label: string, meta: SfxMeta): TreeNode<SfxNodeData> => ({
  value,
  label,
  data: { kind: "sound", meta },
});

const folder = (
  value: string,
  label: string,
  children: TreeNode<SfxNodeData>[],
): TreeNode<SfxNodeData> => ({
  value,
  label,
  data: { kind: "folder" },
  children,
});

const LOCAL_NODES: TreeNode<SfxNodeData>[] = [
  folder("local/footsteps", "footsteps", [
    sound("local/footsteps/concrete.webm", "concrete.webm", {
      duration: 4.82,
      size: 1552761,
      format: "webm",
      rate: "48 kHz",
      channels: "stereo",
      loop: true,
    }),
    sound("local/footsteps/stone.webm", "stone.webm", {
      duration: 1.44,
      size: 26435,
      format: "webm",
      rate: "48 kHz",
      channels: "mono",
      loop: true,
    }),
    sound("local/footsteps/floor.webm", "floor.webm", {
      duration: 1.9,
      size: 28710,
      format: "webm",
      rate: "48 kHz",
      channels: "mono",
      loop: true,
    }),
  ]),
  folder("local/effects", "effects", [
    sound("local/effects/pop_1.webm", "pop_1.webm", {
      duration: 0.14,
      size: 3220,
      format: "webm",
      rate: "48 kHz",
      channels: "mono",
    }),
    sound("local/effects/pop_3.webm", "pop_3.webm", {
      duration: 0.12,
      size: 3094,
      format: "webm",
      rate: "48 kHz",
      channels: "mono",
    }),
    sound("local/effects/void.webm", "sci_fi_hover_high.webm", {
      duration: 0.72,
      size: 9828,
      format: "webm",
      rate: "48 kHz",
      channels: "stereo",
    }),
  ]),
  folder("local/ui", "ui", [
    sound("local/ui/cancel.webm", "cancel.webm", {
      duration: 0.18,
      size: 3424,
      format: "webm",
      rate: "48 kHz",
      channels: "mono",
    }),
    sound("local/ui/toggle_on.webm", "toggle_on.webm", {
      duration: 0.24,
      size: 5521,
      format: "webm",
      rate: "48 kHz",
      channels: "mono",
    }),
  ]),
  sound("local/dramatic_music.webm", "dramatic_music.webm", {
    duration: 18.4,
    size: 538417,
    format: "webm",
    rate: "48 kHz",
    channels: "stereo",
  }),
];

const INITIAL_PACKS: SfxPack[] = [
  {
    id: "calls-flat",
    name: "Calls",
    totalSize: 276695,
    count: 5,
    downloaded: true,
    nodes: [
      sound("calls-flat/dial.m4a", "dial.m4a", {
        duration: 3.1,
        size: 25935,
        format: "m4a",
        rate: "44.1 kHz",
        channels: "mono",
        loop: true,
      }),
      sound("calls-flat/call.m4a", "call.m4a", {
        duration: 8.6,
        size: 202892,
        format: "m4a",
        rate: "44.1 kHz",
        channels: "mono",
        loop: true,
      }),
      sound("calls-flat/accept.m4a", "accept.m4a", {
        duration: 0.68,
        size: 18200,
        format: "m4a",
        rate: "44.1 kHz",
        channels: "mono",
      }),
      sound("calls-flat/reject.m4a", "reject.m4a", {
        duration: 0.54,
        size: 13261,
        format: "m4a",
        rate: "44.1 kHz",
        channels: "mono",
      }),
      sound("calls-flat/end.m4a", "end.m4a", {
        duration: 0.62,
        size: 16107,
        format: "m4a",
        rate: "44.1 kHz",
        channels: "mono",
      }),
    ],
  },
  {
    id: "kenney-impact",
    name: "Kenney Impact",
    totalSize: 1840000,
    count: 24,
    downloaded: false,
    nodes: [
      folder("kenney-impact/wood", "wood", [
        sound("kenney-impact/wood/thud_01.ogg", "thud_01.ogg", {
          duration: 0.31,
          size: 14200,
          format: "ogg",
          rate: "44.1 kHz",
          channels: "mono",
        }),
        sound("kenney-impact/wood/knock_02.ogg", "knock_02.ogg", {
          duration: 0.22,
          size: 10840,
          format: "ogg",
          rate: "44.1 kHz",
          channels: "mono",
        }),
      ]),
      sound("kenney-impact/glass_break.ogg", "glass_break.ogg", {
        duration: 0.96,
        size: 48600,
        format: "ogg",
        rate: "44.1 kHz",
        channels: "stereo",
      }),
    ],
  },
];

function formatDuration(seconds: number): string {
  return seconds >= 10 ? `${Math.round(seconds)}s` : `${seconds.toFixed(2)}s`;
}

function formatDetails(meta: SfxMeta): string {
  const parts: string[] = [];
  if (meta.duration > 0) parts.push(formatDuration(meta.duration));
  if (meta.size !== undefined) parts.push(formatBytes(meta.size));
  parts.push(meta.format.toUpperCase());
  if (meta.rate !== "?") parts.push(meta.rate);
  if (meta.size !== undefined) parts.push(meta.channels);
  if (meta.loop) parts.push("loop");
  return parts.join(" · ");
}

const buildPathTree = (packId: string, entries: readonly FileEntry[], sourceUrl: string) =>
  packTree<SfxNodeData, FileEntry>(
    packId,
    entries,
    (entry, name) => ({
      kind: "sound",
      meta: {
        sha256: entry.sha256,
        duration: entry.duration ?? 0,
        size: entry.size,
        format: name.includes(".") ? name.split(".").pop()!.toLowerCase() : "audio",
        rate: formatRate(entry.sampleRate),
        channels: entry.channels ?? "stereo",
        source: {
          kind: "itch",
          pack: packId,
          file: entry.file,
          sha256: entry.sha256,
          sourceUrl,
        },
      },
    }),
    { kind: "folder" },
  );

function findNode(
  nodes: readonly TreeNode<SfxNodeData>[],
  value: string,
): TreeNode<SfxNodeData> | undefined {
  for (const node of nodes) {
    if (node.value === value) return node;
    if (node.children) {
      const hit = findNode(node.children, value);
      if (hit) return hit;
    }
  }
  return undefined;
}

function formatRate(sampleRate?: number): string {
  if (!sampleRate) return "?";
  const khz = sampleRate / 1000;
  return `${Number.isInteger(khz) ? khz : khz.toFixed(1)} kHz`;
}

function buildUploadedNodes(
  assets: readonly SfxAsset[],
  deleted: ReadonlySet<string>,
): TreeNode<SfxNodeData>[] {
  const byGroup = new Map<string, TreeNode<SfxNodeData>[]>();
  for (const asset of assets) {
    const group = asset.group ?? "other";
    const value = `uploaded/${group}/${asset.name}`;
    if (deleted.has(value)) continue;
    const list = byGroup.get(group) ?? [];
    list.push(
      sound(value, asset.name, {
        url: asset.url,
        duration: asset.duration ?? 0,
        size: asset.size,
        format: asset.format,
        rate: formatRate(asset.sampleRate),
        channels: asset.channels ?? "stereo",
        loop: asset.loop,
        usedIn: asset.usedIn,
        deletable: true,
        source: { kind: "project", name: asset.name, url: asset.url, group: asset.group },
      }),
    );
    byGroup.set(group, list);
  }
  const order = ["footsteps", "effects", "ui", "music", "calls", "unused", "other"];
  return [...byGroup.entries()]
    .sort(([a], [b]) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
    })
    .map(([group, children]) => folder(`uploaded/${group}`, group, children));
}

export function SfxPacks(props: {
  sounds?: readonly SfxAsset[];
  /** Only where recipes can be saved. */
  kit?: Kit;
  /** Whether somebody sees it. Nothing goes on playing in a panel that was left. */
  active?: boolean;
  setting?: LayoutEditor["setting"];
}) {
  const kept = <T extends string | object>(name: string, initial: T) => {
    if (props.setting) return props.setting<T>("sfx-" + name, initial);
    const [read, write] = createSignal<T>(() => initial);
    return [read, (next: T) => void write(() => next)] as const;
  };
  /** The open folders of each list. */
  const [expanded, setExpanded] = kept<Record<string, string[]>>("open", {
    local: [props.sounds ? "uploaded/footsteps" : "local/footsteps"],
  });
  props.kit?.load();
  const live = () => props.sounds !== undefined;
  const [packs, setPacks] = createSignal<SfxPack[]>(INITIAL_PACKS);
  const [catalog, setCatalog] = createSignal<CatalogPack[]>([]);
  const [search, setSearch] = kept<string>("search", "");
  const [selected, setSelected] = kept<string>(
    "selected",
    props.sounds ? "" : "local/footsteps/concrete.webm",
  );
  const [playing, setPlaying] = createSignal<string | null>(null);
  const [loopOverrides, setLoopOverrides] = kept<Record<string, boolean>>("loops", {});
  const [deleted, setDeleted] = createSignal<ReadonlySet<string>>(new Set());
  const shelf = createShelf<CatalogPack>({
    tag: SFX_TAG,
    live,
    active: () => props.active !== false,
    imported(pack) {
      setCatalog((old) => [pack, ...old.filter((p) => p.id !== pack.id)]);
      void props.kit?.refresh();
    },
    remove,
    usedIn: (value) => recipesWith(value).map((name) => `the recipe ${name || "in the tray"}`),
  });
  const { feed, error, setError, Trash, Offer } = shelf;
  let playTimer: ReturnType<typeof setTimeout> | undefined;
  let dlTimer: ReturnType<typeof setInterval> | undefined;
  let audio: HTMLAudioElement | undefined;
  let audition: Audition | undefined;
  let pendingPlay: AbortController | undefined;

  const isLooping = (value: string, meta: SfxMeta) => loopOverrides()[value] ?? Boolean(meta.loop);

  function stopAudio() {
    clearTimeout(playTimer);
    pendingPlay?.abort();
    pendingPlay = undefined;
    audition?.dispose();
    audition = undefined;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audio = undefined;
    }
  }

  createEffect(
    () => props.active === false,
    (left) => {
      if (!left) return;
      stopAudio();
      setPlaying(null);
    },
  );
  onCleanup(() => {
    stopAudio();
    clearInterval(dlTimer);
  });

  const covers = (value: string, pack: string, file: string) => {
    const target = inPack(value);
    return (
      target?.pack === pack &&
      (!target.path || file === target.path || file.startsWith(target.path + "/"))
    );
  };
  const recipesWith = (value: string) =>
    props.kit?.recipesWith((source) =>
      source.kind === "itch"
        ? covers(value, source.pack, source.file)
        : value.startsWith("uploaded/") && value.endsWith("/" + source.name),
    ) ?? [];

  async function remove(value: string) {
    const track = playing();
    const heard = track && inPack(track);
    if (track === value || (heard && covers(value, heard.pack, heard.path))) {
      stopAudio();
      setPlaying(null);
    }
    const target = inPack(value);
    if (target) {
      const left = await request<CatalogPack>("delete", { tag: SFX_TAG, ...target });
      setCatalog((old) =>
        left.sounds.length
          ? old.map((pack) => (pack.id === left.id ? left : pack))
          : old.filter((pack) => pack.id !== left.id),
      );
      void props.kit?.refresh();
    } else {
      if (live()) await request("delete-project", { name: value.split("/").slice(2).join("/") });
      setDeleted((prev) => new Set([...prev, value]));
    }
  }

  if (live()) {
    void Promise.all([
      request<CatalogPack[]>("catalog", { tag: SFX_TAG }, shelf.signal),
      request<Listing[]>("discover", { tag: SFX_TAG }, shelf.signal),
    ])
      .then(([cats, listings]) => {
        setCatalog(cats);
        shelf.setFeed(listings);
      })
      .catch((err) => {
        if (!shelf.signal.aborted) {
          setError(err instanceof Error ? err.message : "Could not load SFX packs.");
        }
      });
  }

  const uploadedNodes = createMemo(() =>
    props.sounds ? buildUploadedNodes(props.sounds, deleted()) : [],
  );
  const primaryNodes = () => (props.sounds ? uploadedNodes() : LOCAL_NODES);
  const primaryCount = () =>
    props.sounds
      ? props.sounds.filter((a) => !deleted().has(`uploaded/${a.group ?? "other"}/${a.name}`))
          .length
      : 9;

  const feedByUrl = createMemo(() => {
    const map = new Map<string, Listing>();
    for (const item of feed()) {
      map.set(sameUrl(item.url), item);
    }
    return map;
  });

  const toMockPackNode = (pack: SfxPack): TreeNode<SfxNodeData> => ({
    value: `pack:${pack.id}`,
    label: pack.name,
    data: {
      kind: "pack",
      packId: pack.id,
      count: pack.count,
      totalSize: pack.totalSize,
      downloaded: pack.downloaded,
    },
    children: pack.downloaded ? pack.nodes : undefined,
  });

  const downloadedNodes = createMemo<TreeNode<SfxNodeData>[]>(() =>
    live()
      ? catalog().map((pack) => {
          const listing = feedByUrl().get(sameUrl(pack.source));
          return {
            value: `itch:${pack.id}`,
            label: pack.title,
            data: {
              kind: "pack",
              packId: pack.id,
              count: pack.sounds.length,
              totalSize: pack.sounds.reduce((sum, { size }) => sum + (size ?? 0), 0) || undefined,
              downloaded: true,
              sourceUrl: pack.source,
              cover: listing?.cover || undefined,
              description: listing?.description || undefined,
            },
            children: buildPathTree(pack.id, pack.sounds, pack.source),
          };
        })
      : packs()
          .filter((pack) => pack.downloaded)
          .map(toMockPackNode),
  );

  const availableNodes = createMemo<TreeNode<SfxNodeData>[]>(() => {
    if (!live()) {
      return packs()
        .filter((pack) => !pack.downloaded)
        .map(toMockPackNode);
    }
    const owned = new Set(catalog().map((p) => sameUrl(p.source)));
    return feed()
      .filter((item) => !owned.has(sameUrl(item.url)))
      .map((item) => ({
        value: `feed:${item.url}`,
        label: item.title,
        data: {
          kind: "pack",
          packId: item.url,
          downloaded: false,
          sourceUrl: item.url,
          cover: item.cover || undefined,
          description: item.description || undefined,
        },
      }));
  });

  function countSounds(nodes: readonly TreeNode<SfxNodeData>[]): number {
    let total = 0;
    for (const node of nodes) {
      if (node.children) total += countSounds(node.children);
      else if (node.data?.kind === "sound") total += 1;
    }
    return total;
  }

  const words = ({ label, data }: TreeNode<SfxNodeData>) =>
    label + " " + (data?.kind === "pack" ? (data.description ?? "") : "");
  const groups = createMemo(() => {
    const query = search().trim().toLowerCase();
    const primary = filterTree(primaryNodes(), query, words);
    const downloaded = filterTree(downloadedNodes(), query, words);
    const available = filterTree(availableNodes(), query, words);
    const list: { id: string; label: string; count: number; nodes: TreeNode<SfxNodeData>[] }[] = [];
    if (!query || primary.length > 0) {
      list.push({
        id: "local",
        label: live() ? "Project" : "Local",
        count: query ? countSounds(primary) : primaryCount(),
        nodes: primary,
      });
    }
    if (!query || downloaded.length > 0) {
      list.push({
        id: "downloaded",
        label: "Downloaded",
        count: downloaded.length,
        nodes: downloaded,
      });
    }
    if (available.length > 0) {
      list.push({ id: "available", label: "Available", count: available.length, nodes: available });
    }
    return list;
  });

  function togglePlay(value: string, meta: SfxMeta) {
    const wasPlaying = playing() === value;
    stopAudio();
    if (wasPlaying) {
      setPlaying(null);
      return;
    }
    setError("");
    setPlaying(value);
    const loop = isLooping(value, meta);
    if (meta.sha256) {
      const controller = new AbortController();
      pendingPlay = controller;
      void prepareSound(
        [meta.sha256],
        { mode: loop ? "loop" : "clip", volume: 1, pace: 1 },
        controller.signal,
        () => {
          if (pendingPlay === controller || playing() === value) {
            stopAudio();
            setPlaying(null);
          }
        },
      )
        .then((player) => {
          if (controller.signal.aborted) {
            player.dispose();
            return;
          }
          audition = player;
          player.move(true, false);
        })
        .catch((err) => {
          if (!controller.signal.aborted) {
            stopAudio();
            setPlaying(null);
            setError(err instanceof Error ? err.message : "Sound unavailable.");
          }
        });
      return;
    }
    if (meta.url) {
      const next = new Audio(meta.url);
      next.loop = loop;
      next.addEventListener("ended", () => {
        if (audio === next && playing() === value) {
          audio = undefined;
          setPlaying(null);
        }
      });
      next.addEventListener("error", () => {
        if (audio === next && playing() === value) {
          audio = undefined;
          setPlaying(null);
        }
      });
      audio = next;
      void next.play().catch(() => {
        if (audio === next && playing() === value) {
          audio = undefined;
          setPlaying(null);
        }
      });
      return;
    }
    if (!loop) {
      playTimer = setTimeout(() => {
        if (playing() === value) setPlaying(null);
      }, meta.duration * 1000);
    }
  }

  function toggleLoop(value: string, meta: SfxMeta) {
    const next = !isLooping(value, meta);
    setLoopOverrides({ ...loopOverrides(), [value]: next });
    if (playing() === value) {
      if (meta.sha256) {
        togglePlay(value, meta);
        togglePlay(value, meta);
        return;
      }
      if (audio) {
        audio.loop = next;
        return;
      }
      clearTimeout(playTimer);
      if (!next) {
        playTimer = setTimeout(() => {
          if (playing() === value) setPlaying(null);
        }, meta.duration * 1000);
      }
    }
  }

  function download(packId: string, total: number, url?: string) {
    if (live() && url) return void shelf.download(url);
    if (shelf.downloading()) return;
    shelf.setDownloading(packId);
    shelf.setStep(null);
    let done = 0;
    dlTimer = setInterval(() => {
      done = Math.min(total, done + Math.ceil(total / 20));
      shelf.setStep({ stage: "download", done, total });
      if (done < total) return;
      clearInterval(dlTimer);
      setPacks((list) =>
        list.map((pack) => (pack.id === packId ? { ...pack, downloaded: true } : pack)),
      );
      shelf.setDownloading(null);
    }, 80);
  }

  return (
    <div class="sfx-library">
      <label class="input">
        {icon(Search)}
        <Input
          placeholder="Search SFX or itch.io packs"
          aria-label="Search SFX or itch.io packs"
          value={search()}
          onValueChange={(value) => setSearch(value)}
        />
        <Show when={search()}>
          <Action
            tip="Clear search"
            class="button sfx-clear"
            data-variant="ghost"
            data-size="icon-sm"
            onClick={() => setSearch("")}
          >
            {icon(X)}
          </Action>
        </Show>
      </label>
      <Show when={error()}>
        <div role="alert" class="sfx-error">
          {error()}
        </div>
      </Show>
      <Show
        when={groups().length > 0}
        fallback={<div class="empty">No matching sounds or packs</div>}
      >
        <div class="sfx-groups">
          {props.kit && <props.kit.Recipes search={search()} />}
          <For each={groups()}>
            {(group) => (
              <div class="sfx-group">
                <div class="sfx-group-label">
                  <span>{group.label}</span>
                  <span class="badge">{group.count}</span>
                </div>
                <FileTree<SfxNodeData>
                  label={group.label}
                  nodes={group.nodes}
                  value={selected() || null}
                  expanded={expanded()[group.id] ?? []}
                  onExpandedChange={(next) => {
                    const closed = (expanded()[group.id] ?? []).filter((id) => !next.includes(id));
                    setExpanded({ ...expanded(), [group.id]: next });
                    const track = playing();
                    if (
                      track &&
                      closed.some((id) =>
                        findNode(findNode(group.nodes, id)?.children ?? [], track),
                      )
                    ) {
                      stopAudio();
                      setPlaying(null);
                    }
                  }}
                  onValueChange={(next) => setSelected(next ?? "")}
                  onAction={(value) => {
                    const hit = findNode(group.nodes, value);
                    if (hit?.data?.kind === "sound") togglePlay(value, hit.data.meta);
                  }}
                  renderIcon={(node, expanded) => (
                    <Switch fallback={icon(AudioLines)}>
                      <Match when={node.data?.kind === "pack" ? node.data : undefined}>
                        {(pack) => (
                          <Show when={pack().cover} fallback={icon(Package)}>
                            {(cover) => (
                              <img class="sfx-thumb" src={cover()} alt="" loading="lazy" />
                            )}
                          </Show>
                        )}
                      </Match>
                      <Match when={node.data?.kind === "folder"}>
                        {icon(expanded ? FolderOpen : Folder)}
                      </Match>
                    </Switch>
                  )}
                  renderLabel={(node) => (
                    <Show
                      when={node.data?.kind === "pack" ? node.data : undefined}
                      fallback={
                        <span class="tree-name" title={node.label}>
                          {node.short ? "…" + node.short : node.label}
                        </span>
                      }
                    >
                      {(pack) => (
                        <PackHoverCard
                          title={node.label}
                          cover={pack().cover}
                          description={pack().description}
                          source={pack().sourceUrl}
                          license={shelf.license(pack().packId)}
                          onOpenChange={(open) => {
                            if (!open) return;
                            if (pack().downloaded) shelf.lookLicense(pack().packId);
                            else if (pack().sourceUrl) shelf.look(pack().sourceUrl!);
                          }}
                        >
                          {node.label}
                        </PackHoverCard>
                      )}
                    </Show>
                  )}
                  renderMeta={(node) => (
                    <Switch>
                      <Match when={node.data?.kind === "pack" ? node.data : undefined}>
                        {(pack) => (
                          <Show
                            when={pack().downloaded}
                            fallback={
                              <Offer
                                label={node.label}
                                url={pack().sourceUrl ?? pack().packId}
                                size={pack().totalSize}
                                count={pack().count}
                                start={() =>
                                  download(pack().packId, pack().totalSize ?? 1, pack().sourceUrl)
                                }
                              />
                            }
                          >
                            <span class="sfx-meta">
                              <span class="sfx-num sfx-dur">{pack().count}</span>
                              <Show when={pack().totalSize}>
                                {(size) => (
                                  <span class="sfx-num sfx-size">{formatBytes(size())}</span>
                                )}
                              </Show>
                              <Show when={live()}>
                                <Trash value={node.value} label={node.label} />
                              </Show>
                            </span>
                          </Show>
                        )}
                      </Match>
                      <Match when={node.data?.kind === "folder" && inPack(node.value)}>
                        <span class="sfx-meta">
                          <Trash value={node.value} label={node.label} />
                        </span>
                      </Match>
                      <Match when={node.data?.kind === "sound" ? node.data.meta : undefined}>
                        {(meta) => {
                          const looping = () => isLooping(node.value, meta());
                          return (
                            <>
                              <Show when={playing() === node.value && meta().duration > 0}>
                                <span
                                  class="sfx-progress sfx-playing"
                                  data-loop={looping() ? "" : undefined}
                                  aria-hidden="true"
                                  style={{ "animation-duration": `${meta().duration}s` }}
                                />
                              </Show>
                              <span class="sfx-meta">
                                <Action
                                  tip={looping() ? "Loop: on" : "Loop: off"}
                                  aria-label={`Loop ${node.label}`}
                                  aria-pressed={looping() ? "true" : "false"}
                                  class="button sfx-loop"
                                  data-variant="ghost"
                                  data-size="icon-sm"
                                  onClick={(event: MouseEvent) => {
                                    event.stopPropagation();
                                    toggleLoop(node.value, meta());
                                  }}
                                >
                                  {icon(Repeat)}
                                </Action>
                                <Show when={meta().duration > 0}>
                                  <span class="sfx-num sfx-dur">
                                    {formatDuration(meta().duration)}
                                  </span>
                                </Show>
                                <Action
                                  tip={formatDetails({ ...meta(), loop: looping() })}
                                  aria-label={`${playing() === node.value ? "Stop" : "Play"} ${node.label}`}
                                  class="button sfx-play"
                                  data-variant="ghost"
                                  data-size="icon-sm"
                                  data-playing={playing() === node.value ? "" : undefined}
                                  onClick={(event: MouseEvent) => {
                                    event.stopPropagation();
                                    setSelected(node.value);
                                    togglePlay(node.value, meta());
                                  }}
                                >
                                  {icon(playing() === node.value ? Square : Play)}
                                </Action>
                                <Show when={props.kit && meta().source}>
                                  {(source) => {
                                    const added = () => props.kit!.has(source());
                                    return (
                                      <Action
                                        tip={added() ? "Remove from the recipe" : "Add to a recipe"}
                                        aria-label={`${added() ? "Remove" : "Add"} ${node.label}`}
                                        aria-pressed={added() ? "true" : "false"}
                                        class="button sfx-add"
                                        data-variant="ghost"
                                        data-size="icon-sm"
                                        onClick={(event: MouseEvent) => {
                                          event.stopPropagation();
                                          props.kit!.toggle({
                                            label: node.short ?? node.label,
                                            source: source(),
                                            duration: meta().duration || undefined,
                                          });
                                        }}
                                      >
                                        {icon(added() ? Check : Plus)}
                                      </Action>
                                    );
                                  }}
                                </Show>
                                <Show when={meta().deletable || (live() && inPack(node.value))}>
                                  <Trash
                                    value={node.value}
                                    label={node.label}
                                    usedIn={meta().usedIn}
                                  />
                                </Show>
                              </span>
                            </>
                          );
                        }}
                      </Match>
                    </Switch>
                  )}
                />
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
