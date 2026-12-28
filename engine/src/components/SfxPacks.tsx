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
  Square,
  X,
} from "lucide";
import { SearchField } from "./ui/Field";
import { RowEnd, RowAction } from "./ui/Row";
import { Notice, Empty, Value } from "./ui/Text";
import { Action, icon } from "./ui/Controls";
import { PackHoverCard } from "./ui/HoverCard";
import { Section } from "./ui/Section";
import { FileTree } from "./ui/Tree";
import { filterTree, inKenneyPack, inPack, packTree, type TreeNode } from "../logic/tree-nodes";
import {
  compareGoodGameCategories,
  fetchGoodGameSounds,
  formatGoodGameCategory,
  type GoodGameSound,
} from "../logic/goodgamesounds";
import { KENNEY_LICENSE, type KenneyPack } from "../logic/kenney";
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
  license?: string;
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
  /** Extra text matched by search (tags, creator, family, category). */
  search?: string;
  /** Optional creator/license shown in tooltip details. */
  credit?: string;
  /** Where a recipe finds it. */
  source?: RecipeClip["source"];
};

type SfxNodeData =
  | {
      kind: "pack";
      packId: string;
      provider?: "itch" | "kenney";
      count?: number;
      totalSize?: number;
      downloaded: boolean;
      sourceUrl?: string;
      cover?: string;
      description?: string;
      license?: string;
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
  if (meta.credit) parts.push(meta.credit);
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

const buildKenneyPathTree = (packId: string, entries: readonly FileEntry[], sourceUrl: string) => {
  const slug = packId.replace(/^kenney:/, "");
  return packTree<SfxNodeData, FileEntry>(
    slug,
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
        credit: `Kenney · ${KENNEY_LICENSE}`,
        source: {
          kind: "kenney",
          pack: slug,
          file: entry.file,
          sha256: entry.sha256,
          sourceUrl,
          creator: "Kenney",
          license: KENNEY_LICENSE,
        },
      },
    }),
    { kind: "folder" },
    "kenney",
  );
};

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

function buildGoodGameNodes(sounds: readonly GoodGameSound[]): TreeNode<SfxNodeData>[] {
  const byCategory = new Map<string, Map<string, TreeNode<SfxNodeData>[]>>();
  for (const item of sounds) {
    let families = byCategory.get(item.category);
    if (!families) byCategory.set(item.category, (families = new Map()));
    let list = families.get(item.family);
    if (!list) families.set(item.family, (list = []));
    const creditParts = [item.creator, item.license].filter(Boolean);
    list.push(
      sound(`ggs/${item.id}`, item.title, {
        url: item.url,
        duration: item.duration,
        size: item.bytes,
        format: "wav",
        rate: "?",
        channels: "stereo",
        search: item.searchText,
        credit: creditParts.length ? creditParts.join(" · ") : undefined,
        source: {
          kind: "ggs",
          id: item.id,
          name: item.title,
          url: item.url,
          ...(item.sourceUrl ? { sourceUrl: item.sourceUrl } : {}),
          ...(item.creator ? { creator: item.creator } : {}),
          ...(item.license ? { license: item.license } : {}),
        },
      }),
    );
  }
  return [...byCategory.entries()]
    .sort(([a], [b]) => compareGoodGameCategories(a, b))
    .map(([category, families]) =>
      folder(
        `ggs/cat/${category}`,
        formatGoodGameCategory(category),
        [...families.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([family, children]) =>
            folder(
              `ggs/fam/${category}/${family}`,
              family,
              [...children].sort((a, b) => a.label.localeCompare(b.label)),
            ),
          ),
      ),
    );
}

export function SfxPacks(props: {
  sounds?: readonly SfxAsset[];
  /** Only where recipes can be saved. */
  kit?: Kit;
  /** Whether somebody sees it. Nothing goes on playing in a panel that was left. */
  active?: boolean;
  /** Play a sound instantly when hovered or focused with the keyboard. */
  quickListen?: boolean;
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
  /** Which top-level groups or external subsections are collapsed. */
  const [collapsed, setCollapsed] = kept<Record<string, boolean>>("collapsed", {});
  props.kit?.load();
  const live = () => props.sounds !== undefined;
  const [packs, setPacks] = createSignal<SfxPack[]>(INITIAL_PACKS);
  const [catalog, setCatalog] = createSignal<CatalogPack[]>([]);
  const [kenneyCatalog, setKenneyCatalog] = createSignal<CatalogPack[]>([]);
  const [kenneyFeed, setKenneyFeed] = createSignal<KenneyPack[]>([]);
  const [goodGameSounds, setGoodGameSounds] = createSignal<GoodGameSound[]>([]);
  const [search, setSearch] = kept<string>("search", "");
  const [selected, setSelected] = kept<string>(
    "selected",
    props.sounds ? "" : "local/footsteps/concrete.webm",
  );
  const [selectedValues, setSelectedValues] = createSignal<string[]>(
    selected() ? [selected()] : [],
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
  let quickPlayed = false;

  const isLooping = (value: string, meta: SfxMeta) => loopOverrides()[value] ?? Boolean(meta.loop);

  function stopAudio() {
    clearTimeout(playTimer);
    pendingPlay?.abort();
    pendingPlay = undefined;
    audition?.dispose();
    audition = undefined;
    quickPlayed = false;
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
  createEffect(
    () => Boolean(props.quickListen),
    (on) => {
      if (!on && quickPlayed) {
        stopAudio();
        setPlaying(null);
      }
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
  const coversKenney = (value: string, pack: string, file: string) => {
    const target = inKenneyPack(value);
    return (
      target?.pack === pack &&
      (!target.path || file === target.path || file.startsWith(target.path + "/"))
    );
  };
  const recipesWith = (value: string) =>
    props.kit?.recipesWith((source) =>
      source.kind === "itch"
        ? covers(value, source.pack, source.file)
        : source.kind === "kenney"
          ? coversKenney(value, source.pack, source.file)
          : source.kind === "project" &&
            value.startsWith("uploaded/") &&
            value.endsWith("/" + source.name),
    ) ?? [];

  async function remove(value: string) {
    const track = playing();
    const heard = track && inPack(track);
    const heardKenney = track && inKenneyPack(track);
    if (
      track === value ||
      (heard && covers(value, heard.pack, heard.path)) ||
      (heardKenney && coversKenney(value, heardKenney.pack, heardKenney.path))
    ) {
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
    } else if (inKenneyPack(value)) {
      const kenneyTarget = inKenneyPack(value)!;
      const left = await request<CatalogPack>("kenney/delete", { ...kenneyTarget });
      setKenneyCatalog((old) =>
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
    const failed = (err: unknown) => {
      if (!shelf.signal.aborted)
        setError(err instanceof Error ? err.message : "Could not load SFX packs.");
    };
    // Apart, so the downloaded packs are there when itch.io isn't.
    request<CatalogPack[]>("catalog", { tag: SFX_TAG }, shelf.signal)
      .then(setCatalog)
      .catch(failed);
    request<Listing[]>("discover", { tag: SFX_TAG }, shelf.signal)
      .then(shelf.setFeed)
      .catch(failed);
    request<CatalogPack[]>("kenney/catalog", {}, shelf.signal)
      .then(setKenneyCatalog)
      .catch(() => {});
    request<KenneyPack[]>("kenney/discover", {}, shelf.signal)
      .then(setKenneyFeed)
      .catch(() => {});
    void fetchGoodGameSounds(shelf.signal)
      .then((list) => setGoodGameSounds(list))
      .catch(() => {});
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

  const kenneyFeedByUrl = createMemo(() => {
    const map = new Map<string, KenneyPack>();
    for (const item of kenneyFeed()) {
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
      ? [
          ...catalog().map((pack) => {
            const listing = feedByUrl().get(sameUrl(pack.source));
            return {
              value: `itch:${pack.id}`,
              label: pack.title,
              data: {
                kind: "pack" as const,
                packId: pack.id,
                provider: "itch" as const,
                count: pack.sounds.length,
                totalSize: pack.sounds.reduce((sum, { size }) => sum + (size ?? 0), 0) || undefined,
                downloaded: true,
                sourceUrl: pack.source,
                cover: listing?.cover || undefined,
                description: listing?.description || undefined,
              },
              children: buildPathTree(pack.id, pack.sounds, pack.source),
            };
          }),
          ...kenneyCatalog().map((pack) => {
            const listing = kenneyFeedByUrl().get(sameUrl(pack.source));
            return {
              value: pack.id,
              label: pack.title,
              data: {
                kind: "pack" as const,
                packId: pack.id,
                provider: "kenney" as const,
                count: pack.sounds.length,
                totalSize: pack.sounds.reduce((sum, { size }) => sum + (size ?? 0), 0) || undefined,
                downloaded: true,
                sourceUrl: pack.source,
                cover: listing?.cover || undefined,
                description: listing?.description || "CC0 1.0 audio pack by Kenney",
                license: pack.license ?? KENNEY_LICENSE,
              },
              children: buildKenneyPathTree(pack.id, pack.sounds, pack.source),
            };
          }),
        ]
      : packs()
          .filter((pack) => pack.downloaded)
          .map(toMockPackNode),
  );

  const availableKenneyNodes = createMemo<TreeNode<SfxNodeData>[]>(() => {
    if (!live()) return [];
    const owned = new Set(kenneyCatalog().map((p) => sameUrl(p.source)));
    return kenneyFeed()
      .filter((item) => !owned.has(sameUrl(item.url)))
      .map((item) => ({
        value: `kenney-feed:${item.id}`,
        label: item.title,
        data: {
          kind: "pack",
          packId: item.id,
          provider: "kenney",
          downloaded: false,
          sourceUrl: item.url,
          cover: item.cover || undefined,
          description: item.description || undefined,
          license: item.license,
        },
      }));
  });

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

  const ggsNodes = createMemo(() => buildGoodGameNodes(goodGameSounds()));

  function countSounds(nodes: readonly TreeNode<SfxNodeData>[]): number {
    let total = 0;
    for (const node of nodes) {
      if (node.children) total += countSounds(node.children);
      else if (node.data?.kind === "sound") total += 1;
    }
    return total;
  }

  const words = ({ label, data }: TreeNode<SfxNodeData>) =>
    label +
    " " +
    (data?.kind === "pack"
      ? (data.description ?? "")
      : data?.kind === "sound"
        ? (data.meta.search ?? "")
        : "");
  type SfxGroup = {
    id: string;
    label: string;
    count: number;
    nodes?: TreeNode<SfxNodeData>[];
    sections?: SfxGroup[];
  };

  const groups = createMemo(() => {
    const query = search().trim().toLowerCase();
    const primary = filterTree(primaryNodes(), query, words);
    const downloaded = filterTree(downloadedNodes(), query, words);
    const available = filterTree(availableNodes(), query, words);
    const kenney = filterTree(availableKenneyNodes(), query, words);
    const ggs = filterTree(ggsNodes(), query, words);
    const list: SfxGroup[] = [];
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
    const external: SfxGroup[] = [];
    if (available.length > 0) {
      external.push({
        id: "itch",
        label: "itch.io",
        count: available.length,
        nodes: available,
      });
    }
    if (kenney.length > 0) {
      external.push({
        id: "kenney",
        label: "Kenney",
        count: kenney.length,
        nodes: kenney,
      });
    }
    if (ggs.length > 0) {
      external.push({
        id: "goodgamesounds",
        label: "Good Game Sounds",
        count: query ? countSounds(ggs) : goodGameSounds().length,
        nodes: ggs,
      });
    }
    if (external.length > 0) {
      list.push({
        id: "external",
        label: "External",
        count: external.reduce((sum, section) => sum + section.count, 0),
        sections: external,
      });
    }
    return list;
  });

  const isGroupOpen = (id: string) => !collapsed()[id];

  const selectedSounds = createMemo(() => {
    const picked = new Set(selectedValues());
    if (picked.size === 0) return [];
    const found: {
      value: string;
      label: string;
      source: RecipeClip["source"];
      duration?: number;
    }[] = [];
    const walk = (nodes: readonly TreeNode<SfxNodeData>[]) => {
      for (const node of nodes) {
        if (picked.has(node.value) && node.data?.kind === "sound" && node.data.meta.source) {
          found.push({
            value: node.value,
            label: node.short ?? node.label,
            source: node.data.meta.source,
            duration: node.data.meta.duration || undefined,
          });
        }
        if (node.children) walk(node.children);
      }
    };
    const walkGroups = (items: readonly SfxGroup[]) => {
      for (const group of items) {
        if (group.nodes) walk(group.nodes);
        if (group.sections) walkGroups(group.sections);
      }
    };
    walkGroups(groups());
    return found;
  });

  const addableSelected = createMemo(() =>
    props.kit ? selectedSounds().filter((item) => !props.kit!.has(item.source)) : [],
  );

  function startAudio(value: string, meta: SfxMeta, fromQuickListen = false) {
    stopAudio();
    quickPlayed = fromQuickListen;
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
          quickPlayed = false;
          setPlaying(null);
        }
      });
      next.addEventListener("error", () => {
        if (audio === next && playing() === value) {
          audio = undefined;
          quickPlayed = false;
          setPlaying(null);
        }
      });
      audio = next;
      void next.play().catch(() => {
        if (audio === next && playing() === value) {
          audio = undefined;
          quickPlayed = false;
          setPlaying(null);
        }
      });
      return;
    }
    if (!loop) {
      playTimer = setTimeout(() => {
        if (playing() === value) {
          quickPlayed = false;
          setPlaying(null);
        }
      }, meta.duration * 1000);
    }
  }

  function togglePlay(value: string, meta: SfxMeta) {
    if (playing() === value) {
      stopAudio();
      setPlaying(null);
      return;
    }
    startAudio(value, meta, false);
  }

  function quickPlay(value: string, meta: SfxMeta) {
    if (!props.quickListen || playing() === value) return;
    startAudio(value, meta, true);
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

  async function downloadKenney(slug: string, url: string) {
    if (shelf.downloading()) return;
    setError("");
    shelf.setDownloading(url);
    shelf.setStep({ stage: "download", done: 0, total: 0 });
    try {
      const pack = await request<CatalogPack>("kenney/import", { slug }, shelf.signal);
      setKenneyCatalog((old) => [pack, ...old.filter((p) => p.id !== pack.id)]);
      void props.kit?.refresh();
    } catch (err) {
      if (!shelf.signal.aborted) {
        setError(err instanceof Error ? err.message : "Could not download Kenney pack.");
      }
    } finally {
      shelf.setDownloading(null);
      shelf.setStep(null);
    }
  }

  function download(packId: string, total: number, url?: string, provider?: "itch" | "kenney") {
    if (live() && provider === "kenney" && url) return void downloadKenney(packId, url);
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
    <div class="pack-browser">
      <SearchField label="Search the sounds" value={search()} change={setSearch} />
      <Show when={error()}>
        <Notice tone="error">{error()}</Notice>
      </Show>
      <Show when={props.kit && selectedSounds().length > 1}>
        <div class="line pack-selection" role="region" aria-label="Selected sounds">
          <Value>{selectedSounds().length} selected</Value>
          <Action
            tip={
              addableSelected().length
                ? `Add ${addableSelected().length} to recipe`
                : "All selected sounds are already in the recipe"
            }
            variant="primary"
            size="small"
            disabled={addableSelected().length === 0}
            onClick={() => {
              props.kit?.addMany(
                addableSelected().map(({ label, source, duration }) => ({
                  label,
                  source,
                  duration,
                })),
              );
            }}
          >
            {icon(Plus)}
            <span>{addableSelected().length ? `Add ${addableSelected().length}` : "Added"}</span>
          </Action>
          <Action
            tip="Clear selection"
            aria-label="Clear selection"
            onClick={() => {
              setSelectedValues([]);
              setSelected("");
            }}
          >
            {icon(X)}
          </Action>
        </div>
      </Show>
      <Show when={groups().length > 0} fallback={<Empty because="search" />}>
        <div class="pack-list">
          {props.kit && <props.kit.Recipes search={search()} />}
          <For each={groups()}>
            {(group) => {
              const renderGroupTree = (section: SfxGroup) => (
                <FileTree<SfxNodeData>
                  label={section.label}
                  nodes={section.nodes ?? []}
                  values={selectedValues()}
                  expanded={expanded()[section.id] ?? []}
                  rowProps={(node) =>
                    node.data?.kind === "sound"
                      ? {
                          onPointerEnter: () => {
                            if (node.data?.kind === "sound") quickPlay(node.value, node.data.meta);
                          },
                        }
                      : {}
                  }
                  onHighlight={(value) => {
                    const hit = findNode(section.nodes ?? [], value);
                    if (hit?.data?.kind === "sound") quickPlay(value, hit.data.meta);
                  }}
                  onExpandedChange={(next) => {
                    const closed = (expanded()[section.id] ?? []).filter(
                      (id) => !next.includes(id),
                    );
                    setExpanded({ ...expanded(), [section.id]: next });
                    const track = playing();
                    if (
                      track &&
                      closed.some((id) =>
                        findNode(findNode(section.nodes ?? [], id)?.children ?? [], track),
                      )
                    ) {
                      stopAudio();
                      setPlaying(null);
                    }
                  }}
                  onValuesChange={(next) => {
                    setSelectedValues(next);
                    setSelected(next.at(-1) ?? "");
                    return true;
                  }}
                  onAction={(value) => {
                    const hit = findNode(section.nodes ?? [], value);
                    if (hit?.data?.kind === "sound") togglePlay(value, hit.data.meta);
                  }}
                  renderIcon={(node, expanded) => (
                    <Switch fallback={icon(AudioLines)}>
                      <Match when={node.data?.kind === "pack" ? node.data : undefined}>
                        {(pack) => (
                          <Show when={pack().cover} fallback={icon(Package)}>
                            {(cover) => (
                              <img class="tree-thumb" src={cover()} alt="" loading="lazy" />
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
                          license={pack().license ?? shelf.license(pack().packId)}
                          onOpenChange={(open) => {
                            if (!open || pack().provider === "kenney") return;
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
                                  download(
                                    pack().packId,
                                    pack().totalSize ?? 1,
                                    pack().sourceUrl,
                                    pack().provider,
                                  )
                                }
                              />
                            }
                          >
                            <RowEnd>
                              <Value width="s">{pack().count}</Value>
                              <Show when={pack().totalSize}>
                                {(size) => <Value width="m">{formatBytes(size())}</Value>}
                              </Show>
                              <Show when={live()}>
                                <Trash value={node.value} label={node.label} />
                              </Show>
                            </RowEnd>
                          </Show>
                        )}
                      </Match>
                      <Match
                        when={
                          node.data?.kind === "folder" &&
                          (inPack(node.value) || inKenneyPack(node.value))
                        }
                      >
                        <RowEnd>
                          <Trash value={node.value} label={node.label} />
                        </RowEnd>
                      </Match>
                      <Match when={node.data?.kind === "sound" ? node.data.meta : undefined}>
                        {(meta) => {
                          const looping = () => isLooping(node.value, meta());
                          return (
                            <>
                              <Show when={playing() === node.value && meta().duration > 0}>
                                <span
                                  class="row-progress row-playing"
                                  data-loop={looping() ? "" : undefined}
                                  aria-hidden="true"
                                  style={{ "animation-duration": `${meta().duration}s` }}
                                />
                              </Show>
                              <RowEnd>
                                <RowAction
                                  tip={looping() ? "Loop: on" : "Loop: off"}
                                  aria-label={`Loop ${node.label}`}
                                  aria-pressed={looping() ? "true" : "false"}
                                  reveal="narrow"
                                  onClick={() => {
                                    toggleLoop(node.value, meta());
                                  }}
                                >
                                  {icon(Repeat)}
                                </RowAction>
                                <Show when={meta().duration > 0}>
                                  <Value width="s">{formatDuration(meta().duration)}</Value>
                                </Show>
                                <RowAction
                                  tip={formatDetails({ ...meta(), loop: looping() })}
                                  aria-label={`${playing() === node.value ? "Stop" : "Play"} ${node.label}`}
                                  reveal="narrow"
                                  data-playing={playing() === node.value ? "" : undefined}
                                  onClick={() => {
                                    if (!selectedValues().includes(node.value)) {
                                      setSelectedValues([node.value]);
                                      setSelected(node.value);
                                    }
                                    togglePlay(node.value, meta());
                                  }}
                                >
                                  {icon(playing() === node.value ? Square : Play)}
                                </RowAction>
                                <Show when={props.kit && meta().source}>
                                  {(source) => {
                                    const added = () => props.kit!.has(source());
                                    const batchAdd = () =>
                                      selectedSounds().length > 1 &&
                                      selectedValues().includes(node.value) &&
                                      addableSelected().length > 0;
                                    return (
                                      <RowAction
                                        tip={
                                          batchAdd()
                                            ? `Add ${addableSelected().length} selected to the recipe`
                                            : added()
                                              ? "Remove from the recipe"
                                              : "Add to a recipe"
                                        }
                                        aria-label={
                                          batchAdd()
                                            ? `Add ${addableSelected().length} selected sounds`
                                            : `${added() ? "Remove" : "Add"} ${node.label}`
                                        }
                                        aria-pressed={added() ? "true" : "false"}
                                        reveal="keep"
                                        onClick={() => {
                                          if (batchAdd()) {
                                            props.kit!.addMany(
                                              addableSelected().map(
                                                ({ label, source: s, duration }) => ({
                                                  label,
                                                  source: s,
                                                  duration,
                                                }),
                                              ),
                                            );
                                            return;
                                          }
                                          props.kit!.toggle({
                                            label: node.short ?? node.label,
                                            source: source(),
                                            duration: meta().duration || undefined,
                                          });
                                        }}
                                      >
                                        {icon(added() ? Check : Plus)}
                                      </RowAction>
                                    );
                                  }}
                                </Show>
                                <Show
                                  when={
                                    meta().deletable ||
                                    (live() && (inPack(node.value) || inKenneyPack(node.value)))
                                  }
                                >
                                  <Trash
                                    value={node.value}
                                    label={node.label}
                                    usedIn={meta().usedIn}
                                  />
                                </Show>
                              </RowEnd>
                            </>
                          );
                        }}
                      </Match>
                    </Switch>
                  )}
                />
              );
              const sectionState = (id: string) =>
                [
                  () => isGroupOpen(id),
                  (next: boolean) => setCollapsed({ ...collapsed(), [id]: !next }),
                ] as const;
              return (
                <Section name={group.label} count={group.count} state={sectionState(group.id)} fit>
                  <Show
                    when={group.sections}
                    fallback={<div class="pack-group">{renderGroupTree(group)}</div>}
                  >
                    {(sections) => (
                      <div class="pack-nested">
                        <For each={sections()}>
                          {(section) => (
                            <Section
                              name={section.label}
                              count={section.count}
                              state={sectionState(section.id)}
                              fit
                            >
                              <div class="pack-group">{renderGroupTree(section)}</div>
                            </Section>
                          )}
                        </For>
                      </div>
                    )}
                  </Show>
                </Section>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}
