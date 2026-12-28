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
  Download,
  Folder,
  FolderOpen,
  LoaderCircle,
  Package,
  Play,
  Plus,
  Repeat,
  Search,
  Square,
  Trash2,
  X,
} from "lucide";
import { Action, Input, icon } from "./ui/Controls";
import { PackHoverCard } from "./ui/HoverCard";
import { FileTree, type TreeNode } from "./ui/Tree";
import { request } from "../library-data";
import { prepareSound, type Audition } from "../sfx";
import type { Evidence } from "../credits";
import type { SfxAsset } from "../host";
import type { RecipeClip } from "../logic/sfx-recipe";
import type { Kit } from "../sfx-composer";

type Listing = { title: string; url: string; cover?: string; description?: string };
type Upload = { id: number; filename: string; size: number };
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
const UPLOAD_CACHE_KEY = "prehog.sfx.uploads.v1";

function loadUploadCache(): Record<string, Upload | null> {
  try {
    const raw = JSON.parse(localStorage.getItem(UPLOAD_CACHE_KEY) ?? "null");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return raw as Record<string, Upload | null>;
    }
  } catch {}
  return {};
}

function saveUploadCache(cache: Record<string, Upload | null>) {
  try {
    localStorage.setItem(UPLOAD_CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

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

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} B`;
}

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

function buildPathTree(
  packId: string,
  entries: readonly FileEntry[],
  sourceUrl: string,
): TreeNode<SfxNodeData>[] {
  type Bucket = {
    folders: Map<string, Bucket>;
    files: TreeNode<SfxNodeData>[];
  };
  const root: Bucket = { folders: new Map(), files: [] };
  for (const entry of entries) {
    const parts = entry.file.split("/").filter(Boolean);
    const filename = parts.pop();
    if (!filename) continue;
    let cursor = root;
    for (const part of parts) {
      let next = cursor.folders.get(part);
      if (!next) {
        next = { folders: new Map(), files: [] };
        cursor.folders.set(part, next);
      }
      cursor = next;
    }
    const ext = filename.includes(".") ? filename.split(".").pop()!.toLowerCase() : "audio";
    cursor.files.push(
      sound(`itch/${packId}/${entry.file}`, filename, {
        sha256: entry.sha256,
        duration: entry.duration ?? 0,
        size: entry.size,
        format: ext,
        rate: formatRate(entry.sampleRate),
        channels: entry.channels ?? "stereo",
        source: {
          kind: "itch",
          pack: packId,
          file: entry.file,
          sha256: entry.sha256,
          sourceUrl,
        },
      }),
    );
  }
  const toNodes = (prefix: string, bucket: Bucket): TreeNode<SfxNodeData>[] => {
    const folders = [...bucket.folders.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, child]) =>
        folder(`${prefix}/${name}`, name, toNodes(`${prefix}/${name}`, child)),
      );
    const files = [...bucket.files].sort((a, b) => a.label.localeCompare(b.label));
    return [...folders, ...files];
  };
  return toNodes(`itch/${packId}`, root);
}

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
}) {
  props.kit?.load();
  const live = () => props.sounds !== undefined;
  const [packs, setPacks] = createSignal<SfxPack[]>(INITIAL_PACKS);
  const [catalog, setCatalog] = createSignal<CatalogPack[]>([]);
  const [feed, setFeed] = createSignal<Listing[]>([]);
  const [error, setError] = createSignal("");
  const [search, setSearch] = createSignal("");
  const [downloading, setDownloading] = createSignal<string | null>(null);
  const [downloadedBytes, setDownloadedBytes] = createSignal(0);
  const [downloadTotal, setDownloadTotal] = createSignal(0);
  const [selected, setSelected] = createSignal<string | null>(
    props.sounds ? null : "local/footsteps/concrete.webm",
  );
  const [playing, setPlaying] = createSignal<string | null>(null);
  const [loopOverrides, setLoopOverrides] = createSignal<Record<string, boolean>>({});
  const [confirmDelete, setConfirmDelete] = createSignal<string | null>(null);
  const [deleted, setDeleted] = createSignal<ReadonlySet<string>>(new Set());
  const [evidence, setEvidence] = createSignal<Record<string, Evidence>>({});
  const requestedEvidence = new Set<string>();
  const [uploadCache, setUploadCache] =
    createSignal<Record<string, Upload | null>>(loadUploadCache());
  const requestedUploads = new Set<string>(Object.keys(loadUploadCache()));

  function cacheUpload(sourceUrl: string, upload: Upload | null) {
    setUploadCache((old) => {
      const next = { ...old, [sourceUrl]: upload };
      saveUploadCache(next);
      return next;
    });
  }
  const lifetime = new AbortController();
  let playTimer: ReturnType<typeof setTimeout> | undefined;
  let confirmTimer: ReturnType<typeof setTimeout> | undefined;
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

  onCleanup(() => {
    stopAudio();
    clearTimeout(confirmTimer);
    clearInterval(dlTimer);
    lifetime.abort();
  });

  function formatUsedTip(usedIn: readonly string[]): string {
    if (usedIn.length === 1) return `Used in: ${usedIn[0]}`;
    return `Used in ${usedIn.length} places: ${usedIn.join(", ")}`;
  }

  function requestDelete(value: string) {
    clearTimeout(confirmTimer);
    if (confirmDelete() === value) {
      setConfirmDelete(null);
      if (playing() === value) {
        stopAudio();
        setPlaying(null);
      }
      setDeleted((prev) => new Set([...prev, value]));
      return;
    }
    setConfirmDelete(value);
    confirmTimer = setTimeout(() => {
      if (confirmDelete() === value) setConfirmDelete(null);
    }, 3000);
  }

  if (live()) {
    void Promise.all([
      request<CatalogPack[]>("catalog", { tag: SFX_TAG }, lifetime.signal),
      request<Listing[]>("discover", { tag: SFX_TAG }, lifetime.signal),
    ])
      .then(([cats, listings]) => {
        setCatalog(cats);
        setFeed(listings);
      })
      .catch((err) => {
        if (!lifetime.signal.aborted) {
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
      map.set(item.url.replace(/\/$/, ""), item);
    }
    return map;
  });

  function loadUploadInfo(sourceUrl: string) {
    if (!live() || requestedUploads.has(sourceUrl)) return;
    requestedUploads.add(sourceUrl);
    void request<Upload[]>("uploads", { tag: SFX_TAG, url: sourceUrl }, lifetime.signal)
      .then((list) => {
        cacheUpload(sourceUrl, list[0] ?? null);
      })
      .catch(() => {
        requestedUploads.delete(sourceUrl);
      });
  }

  function loadLicense(packId: string) {
    if (!live() || requestedEvidence.has(packId)) return;
    requestedEvidence.add(packId);
    void request<Evidence>("evidence", { tag: SFX_TAG, pack: packId }, lifetime.signal)
      .then((data) => setEvidence((old) => ({ ...old, [packId]: data })))
      .catch(() => {});
  }

  function formatLicense(packId: string, downloaded: boolean): string | undefined {
    if (!downloaded) return undefined;
    const data = evidence()[packId];
    if (!data) return undefined;
    if (data.truncated || data.notices.length || data.licenseEvidence.length !== 1) {
      return "License unknown";
    }
    const line = data.licenseEvidence[0]!.trim();
    return /^(?:license: *)?CC(?:0| BY)(?: [1-4]\.0)?$/i.test(line) ? line : "License unknown";
  }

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
          const listing = feedByUrl().get(pack.source.replace(/\/$/, ""));
          return {
            value: `itch:${pack.id}`,
            label: pack.title,
            data: {
              kind: "pack",
              packId: pack.id,
              count: pack.sounds.length,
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
    const owned = new Set(catalog().map((p) => p.source.replace(/\/$/, "")));
    return feed()
      .filter((item) => !owned.has(item.url.replace(/\/$/, "")))
      .map((item) => ({
        value: `feed:${item.url}`,
        label: item.title,
        data: {
          kind: "pack",
          packId: item.url,
          totalSize: uploadCache()[item.url]?.size,
          downloaded: false,
          sourceUrl: item.url,
          cover: item.cover || undefined,
          description: item.description || undefined,
        },
      }));
  });

  function filterTree(
    nodes: readonly TreeNode<SfxNodeData>[],
    query: string,
  ): TreeNode<SfxNodeData>[] {
    if (!query) return [...nodes];
    const out: TreeNode<SfxNodeData>[] = [];
    for (const node of nodes) {
      const desc = node.data?.kind === "pack" ? (node.data.description ?? "") : "";
      const selfMatches =
        node.label.toLowerCase().includes(query) || desc.toLowerCase().includes(query);
      if (node.children) {
        const filteredChildren = selfMatches ? node.children : filterTree(node.children, query);
        if (selfMatches || filteredChildren.length > 0) {
          out.push({ ...node, children: filteredChildren });
        }
      } else if (selfMatches) {
        out.push(node);
      }
    }
    return out;
  }

  function countSounds(nodes: readonly TreeNode<SfxNodeData>[]): number {
    let total = 0;
    for (const node of nodes) {
      if (node.children) total += countSounds(node.children);
      else if (node.data?.kind === "sound") total += 1;
    }
    return total;
  }

  const groups = createMemo(() => {
    const query = search().trim().toLowerCase();
    const primary = filterTree(primaryNodes(), query);
    const downloaded = filterTree(downloadedNodes(), query);
    const available = filterTree(availableNodes(), query);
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

  // Lazily fetch upload sizes when search narrows Available to a few packs (avoids spawning dozens of Butler calls).
  createEffect(
    () => (live() ? (groups().find((g) => g.id === "available")?.nodes ?? []) : []),
    (avail) => {
      if (avail.length === 0 || avail.length > 6) return;
      for (const node of avail) {
        if (node.data?.kind === "pack" && node.data.sourceUrl) {
          loadUploadInfo(node.data.sourceUrl);
        }
      }
    },
  );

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
    setLoopOverrides((prev) => ({ ...prev, [value]: next }));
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

  async function download(packId: string, totalSize?: number, sourceUrl?: string) {
    if (downloading()) return;
    setError("");
    if (live() && sourceUrl) {
      setDownloading(packId);
      setDownloadedBytes(0);
      setDownloadTotal(totalSize ?? 0);
      try {
        let first = uploadCache()[sourceUrl];
        if (first === undefined) {
          const uploads = await request<Upload[]>(
            "uploads",
            { tag: SFX_TAG, url: sourceUrl },
            lifetime.signal,
          );
          first = uploads[0] ?? null;
          cacheUpload(sourceUrl, first);
        }
        if (!first) throw new Error("No free ZIP or build up to 64 MiB.");
        setDownloadTotal(first.size);
        dlTimer = setInterval(() => {
          setDownloadedBytes((prev) => Math.min(first.size * 0.9, prev + first.size * 0.08));
        }, 120);
        const imported = await request<CatalogPack>(
          "import",
          { tag: SFX_TAG, url: sourceUrl, upload: String(first.id) },
          lifetime.signal,
        );
        setDownloadedBytes(first.size);
        setCatalog((old) => [imported, ...old.filter((p) => p.id !== imported.id)]);
        void props.kit?.refresh();
      } catch (err) {
        if (!lifetime.signal.aborted) {
          setError(err instanceof Error ? err.message : "Download failed.");
        }
      } finally {
        clearInterval(dlTimer);
        dlTimer = undefined;
        setDownloading(null);
      }
      return;
    }
    const total = totalSize ?? 1;
    setDownloading(packId);
    setDownloadedBytes(0);
    setDownloadTotal(total);
    const step = Math.ceil(total / 20);
    dlTimer = setInterval(() => {
      const next = Math.min(total, downloadedBytes() + step);
      setDownloadedBytes(next);
      if (next >= total) {
        clearInterval(dlTimer);
        dlTimer = undefined;
        setPacks((list) =>
          list.map((pack) => (pack.id === packId ? { ...pack, downloaded: true } : pack)),
        );
        setDownloading(null);
      }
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
                  value={selected()}
                  defaultExpanded={
                    group.id === "local"
                      ? [props.sounds ? "uploaded/footsteps" : "local/footsteps"]
                      : undefined
                  }
                  onValueChange={setSelected}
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
                      fallback={<span class="tree-name">{node.label}</span>}
                    >
                      {(pack) => (
                        <PackHoverCard
                          title={node.label}
                          cover={pack().cover}
                          description={pack().description}
                          license={formatLicense(pack().packId, pack().downloaded)}
                          onOpenChange={(open) => {
                            if (!open) return;
                            if (pack().downloaded) loadLicense(pack().packId);
                            else if (pack().sourceUrl) loadUploadInfo(pack().sourceUrl!);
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
                        {(pack) => {
                          const isDl = () => downloading() === pack().packId;
                          const total = () =>
                            isDl()
                              ? downloadTotal() || pack().totalSize || 0
                              : (pack().totalSize ?? 0);
                          return (
                            <>
                              <Show when={isDl()}>
                                <span
                                  class="sfx-progress"
                                  aria-hidden="true"
                                  style={{
                                    width: `${total() > 0 ? Math.min(100, (downloadedBytes() / total()) * 100) : 35}%`,
                                  }}
                                />
                              </Show>
                              <span class="sfx-meta">
                                <Show when={pack().count !== undefined}>
                                  <span class="sfx-num sfx-dur">{pack().count}</span>
                                </Show>
                                <Show when={pack().totalSize !== undefined}>
                                  <span class="sfx-num sfx-size">
                                    {formatBytes(pack().totalSize!)}
                                  </span>
                                </Show>
                                <Show when={!pack().downloaded}>
                                  <Action
                                    class="button sfx-dl"
                                    data-size="icon-sm"
                                    disabled={isDl()}
                                    forceOpen={isDl()}
                                    tip={
                                      isDl()
                                        ? total() > 0
                                          ? `${formatBytes(downloadedBytes())}/${formatBytes(total())}`
                                          : "Downloading…"
                                        : "Download"
                                    }
                                    aria-label={`Download ${node.label}`}
                                    onClick={(event: MouseEvent) => {
                                      event.stopPropagation();
                                      void download(
                                        pack().packId,
                                        pack().totalSize,
                                        pack().sourceUrl,
                                      );
                                    }}
                                  >
                                    {isDl() ? icon(LoaderCircle) : icon(Download)}
                                  </Action>
                                </Show>
                              </span>
                            </>
                          );
                        }}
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
                                            label: node.label,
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
                                <Show when={meta().deletable}>
                                  {(() => {
                                    const used = () => meta().usedIn ?? [];
                                    const armed = () => confirmDelete() === node.value;
                                    return (
                                      <Action
                                        tip={
                                          used().length > 0
                                            ? formatUsedTip(used())
                                            : armed()
                                              ? "Click again to delete"
                                              : "Delete unused file"
                                        }
                                        forceOpen={armed()}
                                        aria-label={
                                          used().length > 0
                                            ? `${node.label} is in use`
                                            : armed()
                                              ? `Confirm delete ${node.label}`
                                              : `Delete ${node.label}`
                                        }
                                        class="button sfx-del"
                                        data-variant={armed() ? "warn" : "ghost"}
                                        data-size="icon-sm"
                                        disabled={used().length > 0}
                                        onClick={(event: MouseEvent) => {
                                          event.stopPropagation();
                                          if (used().length === 0) requestDelete(node.value);
                                        }}
                                      >
                                        {icon(Trash2)}
                                      </Action>
                                    );
                                  })()}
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
