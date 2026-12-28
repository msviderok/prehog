/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { createMemo, createSignal, For, Show, onCleanup } from "solid-js";
import { Check, Download, Play, Plus, Square, Star, X } from "lucide";
import { trialEvent } from "../../engine-bridge/footstep-trial";
import { Button } from "./components/ui/Button";
import { Action, AudioRange, Input, Segments, Select, icon } from "./components/ui/Controls";
import { request } from "./library-data";
import type { Evidence } from "./credits";
import { prepareSound, type Setup, type Audition } from "./sfx";

type Listing = { title: string; url: string };
type Upload = { id: number; filename: string; size: number };
type FileEntry = { file: string; sha256: string };
type Pack = {
  id: string;
  title: string;
  source: string;
  creator: string | null;
  sounds: FileEntry[];
};
type Clip = FileEntry & { pack: string };
type Choice = Setup & { clips: Clip[] };
const tag = "sound-effects";
const key = "prehog.sfx.shortlist.v1";
const name = (clip: Clip) => clip.file.split("/").pop();
function saved(): Choice[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(value))
      return value.filter(
        (c) =>
          c &&
          ["clip", "loop", "steps"].includes(c.mode) &&
          Number.isFinite(c.volume) &&
          c.volume >= 0 &&
          c.volume <= 1 &&
          Number.isFinite(c.pace) &&
          c.pace >= 0.5 &&
          c.pace <= 2 &&
          Array.isArray(c.clips) &&
          c.clips.length &&
          c.clips.every(
            (f: Clip) =>
              typeof f?.file === "string" &&
              typeof f.pack === "string" &&
              /^[a-f0-9]{64}$/.test(f.sha256),
          ),
      );
  } catch {}
  return [];
}
const initial: Choice = { mode: "steps", clips: [], pace: 1, volume: 0.75 };
export function SfxBrowser() {
  const [packs, setPacks] = createSignal<Pack[]>([]);
  const [feed, setFeed] = createSignal<Listing[]>([]);
  const [url, setUrl] = createSignal("");
  const [uploads, setUploads] = createSignal<Upload[]>([]);
  const [packFilter, setPackFilter] = createSignal("All");
  const [tab, setTab] = createSignal("Packs");
  const [search, setSearch] = createSignal("");
  const [busy, setBusy] = createSignal("");
  const [error, setError] = createSignal("");
  const [shortlist, setShortlist] = createSignal(saved());
  const [choice, setChoice] = createSignal(initial);
  const [running, setRunning] = createSignal(false);
  const [playing, setPlaying] = createSignal("");
  const [evidence, setEvidence] = createSignal<Record<string, Evidence>>({});
  const lifetime = new AbortController();
  const files = createMemo(() =>
    packs().flatMap((p) => p.sounds.map((f) => ({ ...f, pack: p.id }))),
  );
  const sources = createMemo(() =>
    packs().filter((p) => choice().clips.some((c) => c.pack === p.id)),
  );
  const matches = (text: string) => text.toLowerCase().includes(search().trim().toLowerCase());
  const results = createMemo(() =>
    files().filter((c) => (packFilter() === "All" || packFilter() === c.pack) && matches(c.file)),
  );
  const [limit, setLimit] = createSignal(80);
  let pending: AbortController | undefined;
  let preview: Audition | undefined;
  function stop() {
    pending?.abort();
    preview?.dispose();
    preview = undefined;
    setPlaying("");
  }
  onCleanup(() => {
    stop();
    lifetime.abort();
  });
  function fail(e: unknown) {
    setError(e instanceof Error ? e.message : "Sound unavailable");
  }
  async function task(label: string, fn: () => Promise<void>) {
    if (busy()) return;
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }
  const load = <T,>(action: string, params: Record<string, string> = {}) =>
    request<T>(action, { tag, ...params }, lifetime.signal);
  function discover() {
    void task("Loading packs…", async () => {
      setPacks(await load<Pack[]>("catalog"));
      setFeed(await load<Listing[]>("discover"));
    });
  }
  discover();
  function inspect(link: string) {
    void task("Checking uploads…", async () => {
      const source = link.trim().replace(/\/$/, "");
      setUrl(source);
      setUploads([]);
      const list = await load<Upload[]>("uploads", { url: source });
      if (!list.length) throw new Error("No free ZIP or build up to 64 MiB.");
      setUploads(list);
    });
  }
  function switchTab(next: string) {
    stop();
    setTab(next);
    setSearch("");
    setLimit(80);
  }
  function download(upload: Upload) {
    void task("Downloading…", async () => {
      const pack = await load<Pack>("import", { url: url(), upload: String(upload.id) });
      setPacks((old) => [pack, ...old.filter((p) => p.id !== pack.id)]);
      setUploads([]);
      setUrl("");
      setPackFilter(pack.id);
      switchTab("Files");
    });
  }
  function save(list: Choice[]) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      setShortlist(list);
    } catch {
      setError("Could not save the shortlist locally.");
    }
  }
  function keep(c: Choice) {
    save([c, ...shortlist().filter((item) => JSON.stringify(item) !== JSON.stringify(c))]);
  }
  function select(c: Choice) {
    stop();
    setChoice(c);
    setError("");
    for (const pack of new Set(c.clips.map((f) => f.pack))) {
      if (!evidence()[pack])
        void load<Evidence>("evidence", { pack })
          .then((data) => setEvidence((old) => ({ ...old, [pack]: data })))
          .catch(fail);
    }
  }
  function toggle(clip: Clip) {
    const c = choice();
    const other = c.clips.filter((f) => f.sha256 !== clip.sha256);
    select({
      ...c,
      clips: other.length < c.clips.length ? other : c.mode === "steps" ? [...other, clip] : [clip],
    });
  }
  async function listen(c: Choice, id: string) {
    stop();
    setError("");
    const controller = new AbortController();
    pending = controller;
    setPlaying(id);
    try {
      const player = await prepareSound(
        c.clips.map((f) => f.sha256),
        c,
        controller.signal,
        stop,
      );
      if (controller.signal.aborted) {
        player.dispose();
        return;
      }
      if (id === "trial") {
        setPlaying("");
        if (
          window.dispatchEvent(new CustomEvent(trialEvent, { detail: player, cancelable: true }))
        ) {
          player.dispose();
          throw new Error("Game audio unavailable.");
        }
      } else {
        preview = player;
        if (id === "preview") player.tune(choice().volume, choice().pace);
        player.move(true, running());
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        stop();
        fail(e);
      }
    }
  }
  function tune(change: Partial<Setup>) {
    const next = { ...choice(), ...change };
    setChoice(next);
    if (playing() === "preview") preview?.tune(next.volume, next.pace);
  }
  const single = (f: Clip): Choice => ({ ...initial, mode: "clip", clips: [f] });
  const selected = (clip: Clip) => choice().clips.some((f) => f.sha256 === clip.sha256);
  function license(pack: Pack) {
    const data = evidence()[pack.id];
    if (!data || data.truncated || data.notices.length || data.licenseEvidence.length !== 1)
      return "License unknown";
    const line = data.licenseEvidence[0]!.trim();
    return /^(?:license: *)?CC(?:0| BY)(?: [1-4]\.0)?$/i.test(line) ? line : "License unknown";
  }
  const [showCredits, setShowCredits] = createSignal(false);
  return (
    <div class="sfx">
      <div class="sfx-line">
        <Segments label="Sound library" value={tab()}>
          <For each={["Packs", "Files", "Shortlist"]}>
            {(t) => (
              <Button aria-pressed={tab() === t ? "true" : "false"} onClick={() => switchTab(t)}>
                {t} {t === "Shortlist" ? shortlist().length : t === "Files" ? files().length : ""}
              </Button>
            )}
          </For>
        </Segments>
        <Show when={playing() && playing() !== "preview"}>
          <Action tip="Stop playback" onClick={stop}>
            {icon(Square)}
          </Action>
        </Show>
      </div>
      <Show when={error()}>
        <div role="alert">{error()}</div>
      </Show>
      <Show when={busy()}>
        <div role="status">{busy()}</div>
      </Show>
      <Show when={tab() !== "Shortlist"}>
        <label class="input">
          <Input
            aria-label="Filter sounds or packs"
            placeholder={tab() === "Packs" ? "Filter free packs" : "Filter files"}
            value={search()}
            onValueChange={(v) => {
              setSearch(v);
              setLimit(80);
            }}
          />
        </label>
      </Show>
      <Show when={tab() === "Packs"}>
        <div class="sfx-line">
          <label class="input">
            <Input
              aria-label="itch.io pack URL"
              placeholder="Paste itch.io pack URL"
              value={url()}
              disabled={!!busy()}
              onValueChange={(v) => {
                setUrl(v);
                setUploads([]);
              }}
            />
          </label>
          <Button disabled={!!busy()} onClick={() => (url() ? inspect(url()) : discover())}>
            {url() ? "Check" : "Refresh"}
          </Button>
        </div>
        <For each={uploads()}>
          {(u) => (
            <Button disabled={!!busy()} onClick={() => download(u)}>
              {icon(Download)}
              <span>{u.filename}</span>
              {(u.size / 1048576).toFixed(1)} MB
            </Button>
          )}
        </For>
        <div class="sfx-list">
          <For
            each={feed().filter((p) => matches(p.title))}
            fallback={<small>{busy() ? "" : "No matching packs"}</small>}
          >
            {(p) => (
              <Button data-variant="ghost" disabled={!!busy()} onClick={() => inspect(p.url)}>
                <span>{p.title}</span>
                {packs().some((x) => x.source === p.url) ? icon(Check) : "View"}
              </Button>
            )}
          </For>
        </div>
      </Show>
      <Show when={tab() === "Files"}>
        <Show when={packs().length}>
          <Select
            label="Sound pack"
            value={packFilter()}
            items={["All", ...packs().map((p) => p.id)]}
            name={(id) => packs().find((p) => p.id === id)?.title ?? "All packs"}
            change={(id) => {
              setPackFilter(id);
              setLimit(80);
            }}
          />
        </Show>
        <div class="sfx-list">
          <For
            each={results().slice(0, limit())}
            fallback={
              <small>{files().length ? "No matching sounds" : "No downloaded sounds"}</small>
            }
          >
            {(clip) => (
              <div class="sfx-line">
                <Action
                  tip={clip.file}
                  data-variant="ghost"
                  onClick={() =>
                    playing() === clip.sha256 ? stop() : listen(single(clip), clip.sha256)
                  }
                >
                  {icon(playing() === clip.sha256 ? Square : Play)}
                  <span>{name(clip)}</span>
                </Action>
                <Action
                  tip="Shortlist clip"
                  aria-label="Shortlist clip"
                  onClick={() => keep(single(clip))}
                >
                  {icon(Star)}
                </Action>
                <Action
                  tip={selected(clip) ? "Remove step" : "Select sound"}
                  aria-pressed={selected(clip) ? "true" : "false"}
                  onClick={() => toggle(clip)}
                >
                  {icon(selected(clip) ? Check : Plus)}
                </Action>
              </div>
            )}
          </For>
          <Show when={limit() < results().length}>
            <Button onClick={() => setLimit(limit() + 80)}>Show more</Button>
          </Show>
        </div>
      </Show>
      <Show when={tab() === "Shortlist"}>
        <div class="sfx-list">
          <For each={shortlist()} fallback={<small>No saved sounds</small>}>
            {(c) => (
              <div class="sfx-line">
                <Button onClick={() => select(c)}>
                  <span>{name(c.clips[0]!)}</span>
                  {c.mode} · {c.clips.length}
                </Button>
                <Action
                  tip="Remove from shortlist"
                  onClick={() => save(shortlist().filter((x) => x !== c))}
                >
                  {icon(X)}
                </Action>
              </div>
            )}
          </For>
        </div>
      </Show>
      <div class="sfx-line">
        <Segments label="Playback" value={choice().mode}>
          <For each={["clip", "loop", "steps"] as const}>
            {(mode) => (
              <Button
                aria-pressed={choice().mode === mode ? "true" : "false"}
                onClick={() =>
                  select({
                    ...choice(),
                    mode,
                    clips: mode === "steps" ? choice().clips : choice().clips.slice(0, 1),
                  })
                }
              >
                {mode === "steps" ? "Steps" : mode === "loop" ? "Loop" : "Clip"}
              </Button>
            )}
          </For>
        </Segments>
        <Button disabled={!choice().clips.length} onClick={() => select(initial)}>
          Clear
        </Button>
      </div>
      <Show when={choice().clips.length}>
        <div class="sfx-list">
          <For each={choice().clips}>
            {(f) => (
              <Button data-variant="ghost" onClick={() => toggle(f)}>
                <span>{f.file}</span>
                {icon(X)}
              </Button>
            )}
          </For>
        </div>
        <Button
          onClick={() => setShowCredits(!showCredits())}
          aria-expanded={showCredits() ? "true" : "false"}
        >
          Sources · {sources().length} ·{" "}
          {sources().length && sources().every((p) => license(p) !== "License unknown")
            ? "Review license"
            : "License unknown"}
        </Button>
        <Show when={showCredits()}>
          <For each={sources()}>
            {(p) => (
              <div>
                <For each={choice().clips.filter((f) => f.pack === p.id)}>
                  {(clip) => <div>{clip.file}</div>}
                </For>
                <a href={p.source} target="_blank" rel="noreferrer">
                  {p.title} · {p.creator ?? "Unknown creator"}
                </a>
                <div>{license(p)}</div>
                <For each={evidence()[p.id]?.licenseEvidence}>{(line) => <p>{line}</p>}</For>
                <For each={evidence()[p.id]?.notices}>
                  {(n) => (
                    <details>
                      <summary>{n.name}</summary>
                      {n.text}
                    </details>
                  )}
                </For>
              </div>
            )}
          </For>
        </Show>
        <AudioRange
          label="Volume"
          min={0}
          max={100}
          value={Math.round(choice().volume * 100)}
          change={(v) => tune({ volume: v / 100 })}
        />
        <Show when={choice().mode !== "clip"}>
          <AudioRange
            label="Pace"
            min={50}
            max={200}
            value={Math.round(choice().pace * 100)}
            change={(v) => tune({ pace: v / 100 })}
          />
          <Segments label="Gait" value={running() ? "Run" : "Walk"}>
            <For each={["Walk", "Run"]}>
              {(v) => (
                <Button
                  aria-pressed={(v === "Run") === running() ? "true" : "false"}
                  onClick={() => {
                    setRunning(v === "Run");
                    preview?.move(true, v === "Run");
                  }}
                >
                  {v}
                </Button>
              )}
            </For>
          </Segments>
        </Show>
        <div class="sfx-line">
          <Button onClick={() => (playing() === "preview" ? stop() : listen(choice(), "preview"))}>
            {playing() === "preview" ? "Stop" : "Preview"}
          </Button>
          <Show when={choice().mode !== "clip"}>
            <Button onClick={() => listen(choice(), "trial")}>Try in game</Button>
          </Show>
          <Button onClick={() => keep(choice())}>{icon(Star)} Save</Button>
        </div>
      </Show>
    </div>
  );
}
