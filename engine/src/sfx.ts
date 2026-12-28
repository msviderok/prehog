import type { FootstepTrial } from "../../engine-bridge/footstep-trial";
import { libraryEndpoint } from "../library-tiles.ts";
import {
  buildSequence,
  encodeWav,
  nextStep,
  recipeDuration,
  type RecipeClipSource,
  type SfxRecipe,
} from "./logic/sfx-recipe.ts";

export { nextStep };
export type Mode = "clip" | "loop" | "steps";
export type Setup = { mode: Mode; volume: number; pace: number };
export function timing(mode: Mode, pace: number, running: boolean) {
  const speed = pace * (running ? 2 : 1);
  return { rate: mode === "loop" ? speed : 1, interval: mode === "steps" ? 500 / speed : 0 };
}

async function fetchClipBuffer(
  ctx: BaseAudioContext,
  source: RecipeClipSource,
  signal: AbortSignal,
): Promise<AudioBuffer> {
  if (source.kind === "itch" || source.kind === "kenney") {
    if (!/^[a-f0-9]{64}$/.test(source.sha256)) throw new Error("Invalid sound");
    const response = await fetch(libraryEndpoint + "sound/" + source.sha256, { signal });
    if (response.status === 409) throw new Error("The local sound has changed.");
    if (!response.ok) throw new Error("Sound unavailable. Reopen the pack.");
    return ctx.decodeAudioData(await response.arrayBuffer());
  }
  const response = await fetch(source.url, { signal });
  if (!response.ok) throw new Error(`Could not load ${source.name}.`);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

function scheduleClip(
  ctx: BaseAudioContext,
  destination: AudioNode,
  buffer: AudioBuffer,
  when: number,
  rate: number,
  gainValue: number,
  trimStart: number,
  trimEnd: number,
): AudioBufferSourceNode {
  const node = ctx.createBufferSource();
  const clipGain = ctx.createGain();
  node.buffer = buffer;
  node.playbackRate.value = rate;
  clipGain.gain.value = gainValue;
  node.connect(clipGain).connect(destination);
  const offset = Math.max(0, Math.min(buffer.duration - 0.01, trimStart));
  const end = trimEnd > offset ? Math.min(buffer.duration, trimEnd) : buffer.duration;
  const playDuration = Math.max(0.01, end - offset);
  node.start(when, offset, playDuration);
  return node;
}

export interface Audition extends FootstepTrial {
  tune(volume: number, pace: number, pitch?: number): void;
}

export async function prepareRecipe(recipe: SfxRecipe, signal: AbortSignal): Promise<Audition> {
  if (!recipe.clips.length) throw new Error("Add at least one clip first.");
  let pace = recipe.pace;
  let volume = recipe.volume;
  let pitch = recipe.pitch ?? 0;
  let sequence = buildSequence({ ...recipe, volume: 1 });
  const ctx = new AudioContext();
  const gain = ctx.createGain(),
    pan = ctx.createStereoPanner();
  gain.connect(pan).connect(ctx.destination);
  const buffers: AudioBuffer[] = [];
  const active = new Set<AudioBufferSourceNode>();
  let timer: number | undefined,
    cursor = 0,
    moving = false,
    sprint = false;
  function stop() {
    window.clearTimeout(timer);
    for (const node of active) {
      try {
        node.stop();
      } catch {}
    }
    active.clear();
    moving = false;
  }
  function dispose() {
    stop();
    if (ctx.state !== "closed") void ctx.close();
  }
  try {
    await ctx.resume();
    for (const clip of recipe.clips) {
      signal.throwIfAborted();
      buffers.push(await fetchClipBuffer(ctx, clip.source, signal));
    }
    signal.throwIfAborted();
  } catch (error) {
    dispose();
    throw error;
  }
  gain.gain.value = 1;
  function playStep() {
    if (!moving || !sequence.length) return;
    const step = sequence[cursor % sequence.length]!;
    cursor = (cursor + 1) % sequence.length;
    const buffer = buffers[step.clipIndex];
    if (buffer) {
      const node = scheduleClip(
        ctx,
        gain,
        buffer,
        ctx.currentTime,
        step.rate,
        step.gain * volume,
        step.trimStart,
        step.trimEnd,
      );
      active.add(node);
      node.onended = () => active.delete(node);
    }
    const speed = pace * (sprint ? 2 : 1);
    timer = window.setTimeout(playStep, Math.max(50, 1000 / speed));
  }
  return {
    dispose,
    tune(nextVolume, nextPace, nextPitch = pitch) {
      volume = nextVolume;
      if (pitch !== nextPitch) {
        pitch = nextPitch;
        sequence = buildSequence({ ...recipe, pace, pitch, volume: 1 });
      }
      if (pace !== nextPace) {
        pace = nextPace;
        sequence = buildSequence({ ...recipe, pace, pitch, volume: 1 });
        if (moving) {
          window.clearTimeout(timer);
          timer = window.setTimeout(playStep, Math.max(50, 1000 / (pace * (sprint ? 2 : 1))));
        }
      }
    },
    spatial(nextVolume, position) {
      gain.gain.value = nextVolume;
      pan.pan.value = position;
    },
    move(walking, running) {
      if (!walking) {
        stop();
        return;
      }
      const changed = sprint !== running;
      sprint = running;
      if (!moving) {
        moving = true;
        cursor = 0;
        playStep();
      } else if (changed) {
        window.clearTimeout(timer);
        timer = window.setTimeout(playStep, Math.max(50, 1000 / (pace * (sprint ? 2 : 1))));
      }
    },
  };
}

export async function renderRecipeToWav(
  recipe: SfxRecipe,
  signal: AbortSignal,
): Promise<{ wav: Uint8Array; duration: number }> {
  if (!recipe.clips.length) throw new Error("Add at least one clip before baking.");
  const sampleRate = 48000;
  const duration = recipeDuration(recipe);
  const frameCount = Math.max(1, Math.ceil(duration * sampleRate));
  const ctx = new OfflineAudioContext(2, frameCount, sampleRate);
  const buffers: AudioBuffer[] = [];
  for (const clip of recipe.clips) {
    signal.throwIfAborted();
    buffers.push(await fetchClipBuffer(ctx, clip.source, signal));
  }
  signal.throwIfAborted();
  const sequence = buildSequence(recipe);
  for (const step of sequence) {
    const buffer = buffers[step.clipIndex];
    if (!buffer) continue;
    scheduleClip(
      ctx,
      ctx.destination,
      buffer,
      step.time,
      step.rate,
      step.gain,
      step.trimStart,
      step.trimEnd,
    );
  }
  const rendered = await ctx.startRendering();
  const channels = [rendered.getChannelData(0), rendered.getChannelData(1)];
  return { wav: encodeWav(channels, sampleRate), duration };
}
export async function prepareSound(
  hashes: string[],
  setup: Setup,
  signal: AbortSignal,
  ended: () => void,
): Promise<Audition> {
  let pace = setup.pace;
  const ctx = new AudioContext();
  const gain = ctx.createGain(),
    pan = ctx.createStereoPanner();
  gain.connect(pan).connect(ctx.destination);
  const buffers: AudioBuffer[] = [];
  const active = new Set<AudioBufferSourceNode>();
  let timer: number | undefined,
    last = -1,
    moving = false,
    sprint = false;
  function stop() {
    window.clearTimeout(timer);
    for (const node of active) node.stop();
    active.clear();
    moving = false;
  }
  function dispose() {
    stop();
    if (ctx.state !== "closed") void ctx.close();
  }
  try {
    await ctx.resume();
    for (const hash of hashes) {
      signal.throwIfAborted();
      if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error("Invalid sound");
      const response = await fetch(libraryEndpoint + "sound/" + hash, { signal });
      if (response.status === 409) throw new Error("The local sound has changed.");
      if (!response.ok) throw new Error("Sound unavailable. Reopen the pack.");
      buffers.push(await ctx.decodeAudioData(await response.arrayBuffer()));
    }
    signal.throwIfAborted();
  } catch (error) {
    dispose();
    throw error;
  }
  gain.gain.value = setup.volume;
  function play() {
    const { rate, interval } = timing(setup.mode, pace, sprint);
    const node = ctx.createBufferSource();
    last = nextStep(buffers.length, last, Math.random());
    node.buffer = buffers[last]!;
    node.loop = setup.mode === "loop";
    node.playbackRate.value = rate;
    node.connect(gain);
    active.add(node);
    node.onended = () => {
      if (active.delete(node) && setup.mode === "clip") ended();
    };
    node.start();
    if (interval) timer = window.setTimeout(play, interval);
  }
  function retime() {
    const { rate, interval } = timing(setup.mode, pace, sprint);
    if (interval) {
      window.clearTimeout(timer);
      timer = window.setTimeout(play, interval);
    } else for (const node of active) node.playbackRate.value = rate;
  }
  return {
    dispose,
    tune(volume, nextPace) {
      gain.gain.value = volume;
      if (pace !== nextPace) {
        pace = nextPace;
        if (moving) retime();
      }
    },
    spatial(volume, position) {
      gain.gain.value = setup.volume * volume;
      pan.pan.value = position;
    },
    move(walking, running) {
      if (!walking) {
        stop();
        return;
      }
      const changed = sprint !== running;
      sprint = running;
      if (!moving) {
        moving = true;
        play();
      } else if (changed) {
        retime();
      }
    },
  };
}
