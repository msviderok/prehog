export type RecipeClipSource =
  | {
      kind: "itch";
      pack: string;
      file: string;
      sha256: string;
      sourceUrl?: string;
    }
  | {
      kind: "project";
      name: string;
      url: string;
      group?: string;
    }
  | {
      kind: "ggs";
      id: string;
      name: string;
      url: string;
      sourceUrl?: string;
      creator?: string;
      license?: string;
    }
  | {
      kind: "kenney";
      pack: string;
      file: string;
      sha256: string;
      sourceUrl?: string;
      creator?: string;
      license?: string;
    };

export type RecipeClip = {
  id: string;
  label: string;
  source: RecipeClipSource;
  /** Trim start in seconds (0 = beginning). */
  trimStart: number;
  /** Trim end in seconds (0 = full duration). */
  trimEnd: number;
  /** Per-clip gain multiplier (0..2). */
  gain: number;
  duration?: number;
};

export type SfxRecipe = {
  name: string;
  clips: RecipeClip[];
  /** Number of steps baked into one loop. */
  stepCount: number;
  /** Steps per second (0.5..4). */
  pace: number;
  /** Master volume (0..1). */
  volume: number;
  /** Symmetric random volume variation fraction (0..0.5). */
  volumeJitter: number;
  /** Semitones up or down for every clip (-24..24). Recipes from before it have none. */
  pitch?: number;
  /** Symmetric random playback rate variation fraction (0..0.3). */
  pitchJitter: number;
  /** Deterministic PRNG seed for no-repeat draw and jitter. */
  seed: number;
};

export type StepEvent = {
  index: number;
  time: number;
  clipIndex: number;
  gain: number;
  rate: number;
  trimStart: number;
  trimEnd: number;
};

export const STEP_COUNTS = [4, 6, 8, 12, 16] as const;

export function nextStep(count: number, last: number, draw: number): number {
  if (count <= 1) return 0;
  if (last < 0) return Math.floor(draw * count);
  const index = Math.floor(draw * (count - 1));
  return index >= last ? index + 1 : index;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function clipSourceKey(source: RecipeClipSource): string {
  if (source.kind === "itch") return `itch:${source.sha256}`;
  if (source.kind === "kenney") return `kenney:${source.sha256}`;
  if (source.kind === "ggs") return `ggs:${source.id}`;
  return `project:${source.url}`;
}

export function recipeDuration(recipe: Pick<SfxRecipe, "stepCount" | "pace">): number {
  const pace = clamp(recipe.pace, 0.25, 8);
  const steps = Math.max(1, Math.round(recipe.stepCount));
  return steps / pace;
}

export function slugifyRecipeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function defaultRecipe(name = "footstep-kit"): SfxRecipe {
  return {
    name,
    clips: [],
    stepCount: 8,
    pace: 2,
    volume: 0.75,
    pitch: 0,
    volumeJitter: 0.1,
    pitchJitter: 0.08,
    seed: 1,
  };
}

export function buildSequence(recipe: SfxRecipe): StepEvent[] {
  const count = recipe.clips.length;
  if (count === 0) return [];
  const steps = Math.max(1, Math.round(recipe.stepCount));
  const pace = clamp(recipe.pace, 0.25, 8);
  const interval = 1 / pace;
  const volJitter = clamp(recipe.volumeJitter, 0, 0.5);
  const pitchJitter = clamp(recipe.pitchJitter, 0, 0.3);
  const base = 2 ** (clamp(recipe.pitch ?? 0, -24, 24) / 12);
  const master = clamp(recipe.volume, 0, 1);
  const rng = mulberry32(recipe.seed);
  const events: StepEvent[] = [];
  let last = -1;
  for (let i = 0; i < steps; i++) {
    const clipIndex = nextStep(count, last, rng());
    last = clipIndex;
    const clip = recipe.clips[clipIndex]!;
    const vOffset = volJitter > 0 ? (rng() * 2 - 1) * volJitter : 0;
    const pOffset = pitchJitter > 0 ? (rng() * 2 - 1) * pitchJitter : 0;
    events.push({
      index: i,
      time: i * interval,
      clipIndex,
      gain: clamp(master * clip.gain * (1 + vOffset), 0, 2),
      rate: base * (1 + pOffset),
      trimStart: Math.max(0, clip.trimStart),
      trimEnd: Math.max(0, clip.trimEnd),
    });
  }
  return events;
}

export function validateRecipe(raw: unknown): SfxRecipe | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.name !== "string" || !slugifyRecipeName(r.name)) return null;
  if (!Array.isArray(r.clips)) return null;
  const clips: RecipeClip[] = [];
  for (const item of r.clips) {
    if (!item || typeof item !== "object") return null;
    const c = item as Record<string, unknown>;
    if (typeof c.id !== "string" || typeof c.label !== "string") return null;
    if (!c.source || typeof c.source !== "object") return null;
    const s = c.source as Record<string, unknown>;
    let source: RecipeClipSource;
    if (
      s.kind === "itch" &&
      typeof s.pack === "string" &&
      typeof s.file === "string" &&
      typeof s.sha256 === "string" &&
      /^[a-f0-9]{64}$/.test(s.sha256)
    ) {
      source = {
        kind: "itch",
        pack: s.pack,
        file: s.file,
        sha256: s.sha256,
        ...(typeof s.sourceUrl === "string" ? { sourceUrl: s.sourceUrl } : {}),
      };
    } else if (
      s.kind === "project" &&
      typeof s.name === "string" &&
      typeof s.url === "string" &&
      /^https:\/\//.test(s.url)
    ) {
      source = {
        kind: "project",
        name: s.name,
        url: s.url,
        ...(typeof s.group === "string" ? { group: s.group } : {}),
      };
    } else if (
      s.kind === "kenney" &&
      typeof s.pack === "string" &&
      typeof s.file === "string" &&
      typeof s.sha256 === "string" &&
      /^[a-f0-9]{64}$/.test(s.sha256)
    ) {
      source = {
        kind: "kenney",
        pack: s.pack,
        file: s.file,
        sha256: s.sha256,
        ...(typeof s.sourceUrl === "string" ? { sourceUrl: s.sourceUrl } : {}),
        ...(typeof s.creator === "string" ? { creator: s.creator } : {}),
        ...(typeof s.license === "string" ? { license: s.license } : {}),
      };
    } else if (
      s.kind === "ggs" &&
      typeof s.id === "string" &&
      s.id.trim().length > 0 &&
      typeof s.name === "string" &&
      typeof s.url === "string" &&
      /^https:\/\//.test(s.url)
    ) {
      source = {
        kind: "ggs",
        id: s.id.trim(),
        name: s.name,
        url: s.url,
        ...(typeof s.sourceUrl === "string" ? { sourceUrl: s.sourceUrl } : {}),
        ...(typeof s.creator === "string" ? { creator: s.creator } : {}),
        ...(typeof s.license === "string" ? { license: s.license } : {}),
      };
    } else {
      return null;
    }
    clips.push({
      id: c.id,
      label: c.label,
      source,
      trimStart: clamp(Number(c.trimStart ?? 0), 0, 600),
      trimEnd: clamp(Number(c.trimEnd ?? 0), 0, 600),
      gain: clamp(Number(c.gain ?? 1), 0, 2),
      ...(typeof c.duration === "number" && Number.isFinite(c.duration) && c.duration > 0
        ? { duration: c.duration }
        : {}),
    });
  }
  return {
    name: slugifyRecipeName(r.name),
    clips,
    stepCount: Math.round(clamp(Number(r.stepCount ?? 8), 1, 64)),
    pace: clamp(Number(r.pace ?? 2), 0.25, 8),
    volume: clamp(Number(r.volume ?? 0.75), 0, 1),
    pitch: clamp(Number(r.pitch ?? 0), -24, 24),
    volumeJitter: clamp(Number(r.volumeJitter ?? 0.1), 0, 0.5),
    pitchJitter: clamp(Number(r.pitchJitter ?? 0.08), 0, 0.3),
    seed: Math.floor(Number(r.seed ?? 1)) >>> 0,
  };
}

/** Encode stereo or mono Float32 PCM buffers into a standard 16-bit PCM WAV file. */
export function encodeWav(channels: readonly Float32Array[], sampleRate: number): Uint8Array {
  const numChannels = Math.max(1, channels.length);
  const length = channels[0]?.length ?? 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = clamp(channels[ch]?.[i] ?? 0, -1, 1);
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Uint8Array(buffer);
}
