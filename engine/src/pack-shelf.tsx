/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { Download, ExternalLink, LoaderCircle, Trash2 } from "lucide";
import { Action, icon } from "./components/ui/Controls";
import type { Evidence } from "./credits";
import { request } from "./library-data";

export type Listing = {
  title: string;
  url: string;
  cover?: string;
  description?: string;
};
export type Upload = {
  id: number;
  filename: string;
  size: number;
  /** Why it can't be imported. */
  blocked?: string;
};
type Step = { stage: "download" | "convert" | "index"; done: number; total: number };
const stages = { download: "Downloading", convert: "Converting", index: "Sorting" } as const;
const stepText = (step: Step | null) => {
  if (!step) return "Starting…";
  return stages[step.stage] + (step.total ? ` ${step.done}/${step.total}` : "…");
};

export function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} B`;
}
export const sameUrl = (url: string | null | undefined) => (url ?? "").replace(/\/$/, "");

/** The packs of one tag on itch.io: what can be downloaded, how big it is, and getting and deleting it. */
export function createShelf<P>(options: {
  tag: string;
  /** Without it nothing is asked for. */
  live: () => boolean;
  /** Whether somebody sees it. Sizes are only looked up then. */
  active: () => boolean;
  imported: (pack: P) => void;
  remove: (value: string) => Promise<void>;
  /** What needs it, or something in it. That can't be deleted. Null while nobody knows. */
  usedIn: (value: string) => readonly string[] | null;
}) {
  const { tag } = options;
  const storageKey = "prehog.uploads.v3." + tag;
  const lifetime = new AbortController();
  const { signal } = lifetime;
  function stored(): Record<string, Upload[]> {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (saved && typeof saved === "object" && !Array.isArray(saved)) return saved;
    } catch {}
    return {};
  }
  const [feed, setFeed] = createSignal<Listing[]>([]);
  const [error, setError] = createSignal("");
  const [uploads, setUploads] = createSignal<Record<string, Upload[]>>(stored());
  const [downloading, setDownloading] = createSignal<string | null>(null);
  const [step, setStep] = createSignal<Step | null>(null);
  const [evidence, setEvidence] = createSignal<Record<string, Evidence>>({});
  const [armed, setArmed] = createSignal<string | null>(null);
  const [removing, setRemoving] = createSignal<string | null>(null);
  let armTimer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => {
    clearTimeout(armTimer);
    lifetime.abort();
  });

  const reason = (err: unknown, fallback: string) =>
    err instanceof Error ? err.message : fallback;
  function remember(url: string, list?: Upload[]) {
    const next = { ...stored() };
    if (list) next[url] = list;
    else delete next[url];
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
    setUploads(next);
  }
  const asked = new Map<string, Promise<Upload[]>>();
  /** What a pack consists of. It is remembered, because asking takes seconds. */
  function files(url: string): Promise<Upload[]> {
    const known = stored()[url];
    if (known) return Promise.resolve(known);
    let asking = asked.get(url);
    if (!asking) {
      asking = request<Upload[]>("uploads", { tag, url }, signal)
        .then((list) => {
          remember(url, list);
          return list;
        })
        .finally(() => asked.delete(url));
      asked.set(url, asking);
    }
    return asking;
  }
  const look = (url: string) => {
    if (options.live()) void files(url).catch(() => {});
  };
  // The sizes of all packs, once. Two at a time keep it light.
  createEffect(
    () => (options.live() && options.active() ? feed() : []),
    (packs) => {
      const missing = packs.filter(({ url }) => !(url in stored()));
      const again = new Set<string>();
      let stopped = false;
      const next = async (): Promise<void> => {
        const pack = missing.shift();
        if (!pack || stopped || signal.aborted) return;
        await files(pack.url).catch(() => {
          if (again.has(pack.url)) return;
          again.add(pack.url);
          missing.push(pack);
        });
        return next();
      };
      void next();
      void next();
      return () => {
        stopped = true;
      };
    },
  );

  const key = (url: string, upload?: Upload) => (upload ? `${url}#${upload.id}` : url);
  async function download(url: string, upload?: Upload) {
    if (downloading()) return;
    setError("");
    setDownloading(key(url, upload));
    setStep(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let finished = false;
    const follow = async () => {
      const now = await request<Step | null>("progress", {}, signal).catch(() => null);
      if (finished || signal.aborted) return;
      if (now) setStep(now);
      timer = setTimeout(follow, 250);
    };
    try {
      const file = upload ?? (await files(url))[0];
      if (!file || file.blocked) throw new Error(file?.blocked ?? "Nothing to download there.");
      void follow();
      options.imported(await request<P>("import", { tag, url, upload: String(file.id) }, signal));
    } catch (err) {
      if (!signal.aborted) {
        setError(reason(err, "Download failed."));
        // What was remembered about it can be old.
        remember(url);
      }
    } finally {
      finished = true;
      clearTimeout(timer);
      setDownloading(null);
    }
  }

  async function erase(value: string) {
    setError("");
    setRemoving(value);
    try {
      await options.remove(value);
    } catch (err) {
      setError(reason(err, "Could not delete."));
    } finally {
      setRemoving(null);
    }
  }
  /** The first click asks, the second one does it. */
  function requestDelete(value: string) {
    if (removing()) return;
    clearTimeout(armTimer);
    if (armed() === value) {
      setArmed(null);
      void erase(value);
      return;
    }
    setArmed(value);
    armTimer = setTimeout(() => {
      if (armed() === value) setArmed(null);
    }, 3000);
  }

  const askedLicense = new Set<string>();
  function lookLicense(pack: string) {
    if (!options.live() || askedLicense.has(pack)) return;
    askedLicense.add(pack);
    void request<Evidence>("evidence", { tag, pack }, signal)
      .then((data) => setEvidence((old) => ({ ...old, [pack]: data })))
      .catch(() => {});
  }
  function license(pack: string): string | undefined {
    const data = evidence()[pack];
    if (!data) return undefined;
    if (data.truncated || data.notices.length || data.licenseEvidence.length !== 1)
      return "License unknown";
    const line = data.licenseEvidence[0]!.trim();
    return /^(?:license: *)?CC(?:0| BY)(?: [1-4]\.0)?$/i.test(line) ? line : "License unknown";
  }

  /** Why a pack can't be downloaded here. */
  function cannot(url: string) {
    const list = uploads()[url];
    if (!list) return undefined;
    if (!list.length) return "Nothing to download";
    return list.every((file) => file.blocked) ? list[0]!.blocked : undefined;
  }

  function Trash(p: { value: string; label: string; usedIn?: readonly string[] }) {
    const known = () => options.usedIn(p.value);
    const used = () => [...(p.usedIn ?? []), ...(known() ?? [])];
    const locked = () => !known() || used().length > 0;
    const ready = () => armed() === p.value;
    const tip = () => {
      if (!known()) return "Not known yet if it is in use";
      if (used().length)
        return used().length === 1
          ? `Used in: ${used()[0]}`
          : `Used in ${used().length} places: ${used().join(", ")}`;
      return ready() ? "Click again to delete" : "Delete";
    };
    return (
      <Action
        tip={tip()}
        forceOpen={ready() && !locked()}
        aria-label={
          used().length
            ? `${p.label} is in use`
            : `${ready() ? "Confirm delete" : "Delete"} ${p.label}`
        }
        class="button sfx-del"
        data-variant={ready() ? "warn" : "ghost"}
        data-size="icon-sm"
        disabled={locked() || removing() === p.value}
        onClick={(event: MouseEvent) => {
          event.stopPropagation();
          if (!locked()) requestDelete(p.value);
        }}
      >
        {icon(Trash2)}
      </Action>
    );
  }

  /** The end of the row of something that can be downloaded: its size and its button. */
  function Offer(p: {
    label: string;
    url: string;
    /** One file of the pack. Without it the first one is taken. */
    upload?: Upload;
    /** What is known without asking. */
    size?: number;
    count?: number;
    start?: () => void;
  }) {
    const file = () => p.upload ?? uploads()[p.url]?.[0];
    const size = () => p.size ?? file()?.size;
    const why = () => (p.upload ? p.upload.blocked : cannot(p.url));
    const busy = () => downloading() === key(p.url, p.upload);
    return (
      <>
        <Show when={busy()}>
          <span
            class="sfx-progress"
            aria-hidden="true"
            style={{
              width: `${step()?.total ? Math.min(100, (step()!.done / step()!.total) * 100) : 0}%`,
            }}
          />
        </Show>
        <span class="sfx-meta">
          <Show when={p.count !== undefined}>
            <span class="sfx-num sfx-dur">{p.count}</span>
          </Show>
          <Show when={size()}>
            {(bytes) => <span class="sfx-num sfx-size">{formatBytes(bytes())}</span>}
          </Show>
          <Show
            when={why()}
            fallback={
              <Action
                class="button sfx-dl"
                data-size="icon-sm"
                disabled={busy()}
                forceOpen={busy()}
                tip={busy() ? stepText(step()) : `Download ${file()?.filename ?? ""}`}
                aria-label={`Download ${p.label}`}
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  if (p.start) p.start();
                  else void download(p.url, p.upload);
                }}
              >
                {busy() ? icon(LoaderCircle) : icon(Download)}
              </Action>
            }
          >
            {(text) => (
              <Action
                class="button sfx-dl"
                data-size="icon-sm"
                data-variant="ghost"
                tip={`${text()}. Open the page`}
                aria-label={`Open the page of ${p.label}`}
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  window.open(p.url, "_blank", "noreferrer");
                }}
              >
                {icon(ExternalLink)}
              </Action>
            )}
          </Show>
        </span>
      </>
    );
  }

  return {
    signal,
    feed,
    setFeed,
    error,
    setError,
    uploads,
    files,
    look,
    download,
    downloading,
    setDownloading,
    setStep,
    license,
    lookLicense,
    Trash,
    Offer,
  };
}
