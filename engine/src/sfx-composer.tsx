/* oxlint-disable tailwindcss/no-unknown-classes -- Scoped editor CSS. */
import { For, Show, createMemo, createSignal, onCleanup } from "solid-js";
import { AlertTriangle, Dices, Download, Play, RotateCcw, Save, Square, Trash2, X } from "lucide";
import { trialEvent } from "../../engine-bridge/footstep-trial";
import { Button } from "./components/ui/Button";
import { Action, AudioRange, Input, Segments, Select, icon } from "./components/ui/Controls";
import type { Evidence } from "./credits";
import type { LayoutEditor } from "./layout-editor";
import { libraryEndpoint } from "../library-tiles.ts";
import { request } from "./library-data";
import {
  STEP_COUNTS,
  clipSourceKey,
  defaultRecipe,
  mulberry32,
  recipeDuration,
  slugifyRecipeName,
  type RecipeClip,
  type SfxRecipe,
} from "./logic/sfx-recipe";
import { prepareRecipe, renderRecipeToWav, type Audition } from "./sfx";

type FileEntry = { file: string; sha256: string; duration?: number };
type Pack = {
  id: string;
  title: string;
  source: string;
  creator: string | null;
  sounds: FileEntry[];
};
type BakeResult = {
  ok?: boolean;
  uploaded?: boolean;
  name?: string;
  url?: string;
  localPath?: string;
  size?: number;
  duration?: number;
  notice?: string;
  error?: string;
};

const SFX_TAG = "sound-effects";

function formatLicense(data: Evidence | undefined): string {
  if (!data || data.truncated || data.notices.length || data.licenseEvidence.length !== 1) {
    return "License unknown";
  }
  const line = data.licenseEvidence[0]!.trim();
  return /^(?:license: *)?CC(?:0| BY)(?: [1-4]\.0)?$/i.test(line) ? line : "License unknown";
}

function formatSeconds(s: number): string {
  return `${s.toFixed(2)}s`;
}

/** The recipe that is being composed. It stays while the panel or the engine is closed. */
export function createKit(setting: LayoutEditor["setting"]) {
  const [packs, setPacks] = createSignal<Pack[]>([]);
  const [recipes, setRecipes] = createSignal<SfxRecipe[]>([]);
  const [recipe, setRecipe] = setting<SfxRecipe>("recipe", defaultRecipe());
  const [running, setRunning] = createSignal(false);
  const [playing, setPlaying] = createSignal(false);
  const [busy, setBusy] = createSignal("");
  const [status, setStatus] = createSignal("");
  const [error, setError] = createSignal("");
  const [evidence, setEvidence] = createSignal<Record<string, Evidence>>({});
  const [showSources, setShowSources] = createSignal(false);

  const lifetime = new AbortController();
  let pending: AbortController | undefined;
  let preview: Audition | undefined;

  const selectedKeys = createMemo(
    () => new Set(recipe().clips.map((c) => clipSourceKey(c.source))),
  );

  const usedPacks = createMemo(() => {
    const ids = new Set<string>();
    for (const c of recipe().clips) {
      if (c.source.kind === "itch") ids.add(c.source.pack);
    }
    return packs().filter((p) => ids.has(p.id));
  });

  const hasUnknownLicense = createMemo(() =>
    usedPacks().some((p) => formatLicense(evidence()[p.id]) === "License unknown"),
  );

  function silence() {
    pending?.abort();
    pending = undefined;
    preview?.dispose();
    preview = undefined;
  }
  function stopAudio() {
    silence();
    setPlaying(false);
  }

  // Nothing may be written while the engine closes: that throws, and leaves half of it on the screen.
  onCleanup(() => {
    silence();
    lifetime.abort();
  });

  async function loadCatalog() {
    try {
      const list = await request<Pack[]>("catalog", { tag: SFX_TAG }, lifetime.signal);
      setPacks(list);
    } catch {}
  }

  async function loadRecipes() {
    try {
      const response = await fetch(libraryEndpoint + "recipes", {
        headers: { "X-Prehog-Editor": "1" },
        signal: lifetime.signal,
      });
      if (!response.ok) return;
      const list = (await response.json()) as SfxRecipe[];
      if (Array.isArray(list)) setRecipes(list);
    } catch {}
  }

  let loaded = false;
  /** Once somebody looks at the sounds. */
  function load() {
    if (loaded) return;
    loaded = true;
    void loadCatalog();
    void loadRecipes();
    for (const { source } of recipe().clips)
      if (source.kind === "itch") fetchEvidenceFor(source.pack);
  }

  function fetchEvidenceFor(packId: string) {
    if (evidence()[packId]) return;
    void request<Evidence>("evidence", { tag: SFX_TAG, pack: packId }, lifetime.signal)
      .then((data) => setEvidence((prev) => ({ ...prev, [packId]: data })))
      .catch(() => {});
  }

  function updateRecipe(patch: Partial<SfxRecipe>) {
    setRecipe({ ...recipe(), ...patch });
  }

  function addClips(clips: Omit<RecipeClip, "id" | "trimStart" | "trimEnd" | "gain">[]) {
    if (!clips.length) return;
    const seen = new Set(selectedKeys());
    const added: RecipeClip[] = [];
    for (const clip of clips) {
      const key = clipSourceKey(clip.source);
      if (seen.has(key)) continue;
      seen.add(key);
      if (clip.source.kind === "itch") fetchEvidenceFor(clip.source.pack);
      added.push({
        ...clip,
        id: key,
        trimStart: 0,
        trimEnd: 0,
        gain: 1,
      });
    }
    if (added.length) updateRecipe({ clips: [...recipe().clips, ...added] });
  }

  function addOrRemoveClip(clip: RecipeClip) {
    const key = clipSourceKey(clip.source);
    if (selectedKeys().has(key)) {
      updateRecipe({ clips: recipe().clips.filter((c) => clipSourceKey(c.source) !== key) });
      return;
    }
    if (clip.source.kind === "itch") fetchEvidenceFor(clip.source.pack);
    updateRecipe({ clips: [...recipe().clips, clip] });
  }

  function updateClip(id: string, patch: Partial<RecipeClip>) {
    updateRecipe({
      clips: recipe().clips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  }

  function removeClip(id: string) {
    updateRecipe({ clips: recipe().clips.filter((c) => c.id !== id) });
  }

  function loadRecipe(next: SfxRecipe) {
    stopAudio();
    setRecipe(next);
    setError("");
    setStatus(`Loaded ${next.name}`);
    for (const c of next.clips) {
      if (c.source.kind === "itch") fetchEvidenceFor(c.source.pack);
    }
  }

  async function runRecipe(target: "preview" | "trial", restart = false) {
    if (target === "preview" && playing() && !restart) {
      stopAudio();
      return;
    }
    if (restart) {
      pending?.abort();
      pending = undefined;
    } else {
      stopAudio();
    }
    setError("");
    setStatus("");
    const controller = new AbortController();
    pending = controller;
    if (target === "preview") setPlaying(true);
    try {
      const player = await prepareRecipe(recipe(), controller.signal);
      if (controller.signal.aborted) {
        player.dispose();
        return;
      }
      if (target === "trial") {
        stopAudio();
        if (
          window.dispatchEvent(new CustomEvent(trialEvent, { detail: player, cancelable: true }))
        ) {
          player.dispose();
          throw new Error("Game audio unavailable.");
        }
        setStatus("Footstep trial active");
        return;
      }
      preview?.dispose();
      preview = player;
      player.move(true, running());
    } catch (err) {
      if (!controller.signal.aborted) {
        stopAudio();
        setError(err instanceof Error ? err.message : "Could not play kit.");
      }
    }
  }

  function tuneVolume(pct: number) {
    const volume = pct / 100;
    updateRecipe({ volume });
    if (playing()) preview?.tune(volume, recipe().pace);
  }

  function tunePace(pct: number) {
    const pace = pct / 100;
    updateRecipe({ pace });
    if (playing()) preview?.tune(recipe().volume, pace);
  }

  function rerollSeed() {
    const seed = Math.floor(Math.random() * 1_000_000) + 1;
    const rng = mulberry32(seed);
    const volume = Math.round((0.6 + rng() * 0.3) * 100) / 100;
    const pace = Math.round((1.2 + rng() * 1.6) * 20) / 20;
    const volumeJitter = Math.round((0.05 + rng() * 0.2) * 100) / 100;
    const pitchJitter = Math.round((0.03 + rng() * 0.13) * 100) / 100;
    updateRecipe({ seed, volume, pace, volumeJitter, pitchJitter });
    if (playing()) void runRecipe("preview", true);
  }

  function resetSettings() {
    const defaults = defaultRecipe(recipe().name);
    updateRecipe({
      stepCount: defaults.stepCount,
      pace: defaults.pace,
      volume: defaults.volume,
      volumeJitter: defaults.volumeJitter,
      pitchJitter: defaults.pitchJitter,
    });
    if (playing()) preview?.tune(defaults.volume, defaults.pace);
  }

  async function saveRecipe() {
    const slug = slugifyRecipeName(recipe().name);
    if (!slug) {
      setError("Enter a recipe name.");
      return;
    }
    setBusy("Saving…");
    setError("");
    setStatus("");
    try {
      const payload = { ...recipe(), name: slug };
      const response = await fetch(libraryEndpoint + "recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Prehog-Editor": "1" },
        body: JSON.stringify(payload),
        signal: lifetime.signal,
      });
      const result = (await response.json()) as SfxRecipe & { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not save recipe.");
      setRecipe(result);
      setRecipes((prev) => [result, ...prev.filter((r) => r.name !== result.name)]);
      setStatus(`Saved ${result.name}.json`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save recipe.");
    } finally {
      setBusy("");
    }
  }

  async function deleteRecipe(name: string) {
    setBusy("Deleting…");
    setError("");
    try {
      const response = await fetch(libraryEndpoint + "recipes?" + new URLSearchParams({ name }), {
        method: "DELETE",
        headers: { "X-Prehog-Editor": "1" },
        signal: lifetime.signal,
      });
      if (!response.ok) throw new Error("Could not delete recipe.");
      setRecipes((prev) => prev.filter((r) => r.name !== name));
      setStatus(`Deleted ${name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete recipe.");
    } finally {
      setBusy("");
    }
  }

  async function bakeLoop() {
    const slug = slugifyRecipeName(recipe().name);
    if (!slug) {
      setError("Enter a sound name before baking.");
      return;
    }
    if (!recipe().clips.length) {
      setError("Add at least one clip before baking.");
      return;
    }
    stopAudio();
    setBusy("Baking…");
    setError("");
    setStatus("");
    try {
      const { wav } = await renderRecipeToWav(recipe(), lifetime.signal);
      const response = await fetch(
        libraryEndpoint + "bake-sfx?" + new URLSearchParams({ name: slug }),
        {
          method: "POST",
          headers: { "Content-Type": "audio/wav", "X-Prehog-Editor": "1" },
          body: wav as BodyInit,
          signal: lifetime.signal,
        },
      );
      const result = (await response.json()) as BakeResult;
      if (!response.ok || result.error) {
        throw new Error(result.error || "Could not bake loop.");
      }
      setStatus(
        result.uploaded
          ? `Baked ${result.name} → manifest.json`
          : result.notice || `Saved ${result.localPath}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not bake loop.");
    } finally {
      setBusy("");
    }
  }

  /** What went wrong, or what takes a moment. */
  const Notes = () => (
    <>
      <Show when={error()}>
        <div class="sfx-error" role="alert">
          {error()}
        </div>
      </Show>
      <Show when={status() || busy()}>
        <small role="status">{busy() || status()}</small>
      </Show>
    </>
  );
  /** Saved recipes, for the list of sounds. */
  function Recipes(props: { search: string }) {
    const matches = createMemo(() => {
      const query = props.search.trim().toLowerCase();
      return recipes().filter((item) => item.name.toLowerCase().includes(query));
    });
    return (
      <Show when={matches().length}>
        <div class="sfx-group">
          <div class="sfx-group-label">
            <span>Recipes</span>
            <span class="badge">{matches().length}</span>
          </div>
          <Show when={!recipe().clips.length}>
            <Notes />
          </Show>
          <For each={matches()}>
            {(item) => (
              <div class="sfx-line">
                <Button data-variant="ghost" onClick={() => loadRecipe(item)}>
                  <span>{item.name}</span>
                  <small>
                    {item.clips.length} · {formatSeconds(recipeDuration(item))}
                  </small>
                </Button>
                <Action
                  tip={`Delete ${item.name}`}
                  data-variant="ghost"
                  onClick={() => void deleteRecipe(item.name)}
                >
                  {icon(Trash2)}
                </Action>
              </div>
            )}
          </For>
        </div>
      </Show>
    );
  }
  /** Under the list, as long as there is something in it. */
  function Tray() {
    onCleanup(() => queueMicrotask(stopAudio));
    return (
      <div class="sfx sfx-tray" role="group" aria-label="Recipe">
        <Notes />
        <div class="sfx-line">
          <label class="input">
            <Input
              aria-label="Recipe name"
              placeholder="Recipe name"
              value={recipe().name}
              onValueChange={(name) => updateRecipe({ name })}
            />
          </label>
          <Action tip="Save recipe" disabled={!!busy()} onClick={() => void saveRecipe()}>
            {icon(Save)}
          </Action>
          <Action
            tip="Clear kit"
            onClick={() => {
              stopAudio();
              updateRecipe({ clips: [] });
              setError("");
              setStatus("");
            }}
          >
            {icon(X)}
          </Action>
        </div>

        <div class="sfx-list">
          <For each={recipe().clips}>
            {(clip) => (
              <div class="sfx-clip">
                <div class="sfx-line">
                  <span>{clip.label}</span>
                  <Action
                    tip="Remove clip"
                    data-variant="ghost"
                    onClick={() => removeClip(clip.id)}
                  >
                    {icon(X)}
                  </Action>
                </div>
                <AudioRange
                  label="Gain"
                  min={0}
                  max={200}
                  value={Math.round(clip.gain * 100)}
                  change={(v) => updateClip(clip.id, { gain: v / 100 })}
                />
                <div class="sfx-line">
                  <label class="sfx-meta">
                    In
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      aria-label={`${clip.label} trim start`}
                      value={String(clip.trimStart)}
                      onValueChange={(v) =>
                        updateClip(clip.id, {
                          trimStart: Math.max(0, Number.parseFloat(v) || 0),
                        })
                      }
                    />
                  </label>
                  <label class="sfx-meta">
                    Out
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      aria-label={`${clip.label} trim end`}
                      value={String(clip.trimEnd)}
                      onValueChange={(v) =>
                        updateClip(clip.id, {
                          trimEnd: Math.max(0, Number.parseFloat(v) || 0),
                        })
                      }
                    />
                  </label>
                </div>
              </div>
            )}
          </For>
        </div>

        <Show when={usedPacks().length}>
          <Button
            class={hasUnknownLicense() ? "sfx-warn" : undefined}
            aria-expanded={showSources() ? "true" : "false"}
            onClick={() => setShowSources((v) => !v)}
          >
            <Show when={hasUnknownLicense()}>{icon(AlertTriangle)}</Show>
            Sources · {usedPacks().length} · {hasUnknownLicense() ? "License unknown" : "Review"}
          </Button>
          <Show when={showSources()}>
            <For each={usedPacks()}>
              {(p) => (
                <div class="sfx-meta">
                  <a href={p.source} target="_blank" rel="noreferrer">
                    {p.title} · {p.creator ?? "Unknown"}
                  </a>
                  <span>{formatLicense(evidence()[p.id])}</span>
                </div>
              )}
            </For>
          </Show>
        </Show>

        <AudioRange
          label="Volume"
          min={0}
          max={100}
          value={Math.round(recipe().volume * 100)}
          change={tuneVolume}
        />
        <AudioRange
          label="Pace"
          min={50}
          max={400}
          value={Math.round(recipe().pace * 100)}
          change={tunePace}
        />
        <AudioRange
          label="Vol jitter"
          min={0}
          max={50}
          value={Math.round(recipe().volumeJitter * 100)}
          change={(v) => updateRecipe({ volumeJitter: v / 100 })}
        />
        <AudioRange
          label="Pitch jitter"
          min={0}
          max={30}
          value={Math.round(recipe().pitchJitter * 100)}
          change={(v) => updateRecipe({ pitchJitter: v / 100 })}
        />

        <div class="sfx-line">
          <Select
            label="Steps"
            value={String(recipe().stepCount)}
            items={STEP_COUNTS.map(String)}
            name={(v) => `${v} steps`}
            change={(v) => updateRecipe({ stepCount: Number(v) })}
          />
          <small>
            {formatSeconds(recipeDuration(recipe()))} · #{recipe().seed}
          </small>
          <Action tip="Reset to defaults" onClick={resetSettings}>
            {icon(RotateCcw)}
          </Action>
          <Action tip="Re-roll seed & settings" onClick={rerollSeed}>
            {icon(Dices)}
          </Action>
        </div>

        <Segments label="Gait" value={running() ? "Run" : "Walk"}>
          <For each={["Walk", "Run"]}>
            {(gait) => (
              <Button
                aria-pressed={(gait === "Run") === running() ? "true" : "false"}
                onClick={() => {
                  setRunning(gait === "Run");
                  preview?.move(true, gait === "Run");
                }}
              >
                {gait}
              </Button>
            )}
          </For>
        </Segments>

        <div class="sfx-line">
          <Button onClick={() => void runRecipe("preview")}>
            {icon(playing() ? Square : Play)}
            {playing() ? "Stop" : "Preview"}
          </Button>
          <Button onClick={() => void runRecipe("trial")}>Try in game</Button>
          <Button data-variant="primary" disabled={!!busy()} onClick={() => void bakeLoop()}>
            {icon(Download)}
            Bake
          </Button>
        </div>
      </div>
    );
  }
  return {
    load,
    refresh: loadCatalog,
    any: () => recipe().clips.length > 0,
    /** The recipes that need a sound of this kind. */
    recipesWith: (test: (source: RecipeClip["source"]) => boolean) => [
      ...new Set(
        [recipe(), ...recipes()]
          .filter(({ clips }) => clips.some(({ source }) => test(source)))
          .map(({ name }) => name),
      ),
    ],
    has: (source: RecipeClip["source"]) => selectedKeys().has(clipSourceKey(source)),
    addMany: addClips,
    toggle: (clip: Omit<RecipeClip, "id" | "trimStart" | "trimEnd" | "gain">) =>
      addOrRemoveClip({
        ...clip,
        id: clipSourceKey(clip.source),
        trimStart: 0,
        trimEnd: 0,
        gain: 1,
      }),
    Recipes,
    Tray,
  };
}
export type Kit = ReturnType<typeof createKit>;
