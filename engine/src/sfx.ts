import type { FootstepTrial } from "../../engine-bridge/footstep-trial";
import { libraryEndpoint } from "../library-tiles.ts";

export type Mode = "clip" | "loop" | "steps";
export type Setup = { mode: Mode; volume: number; pace: number };
export function nextStep(count: number, last: number, draw: number) {
  if (count <= 1) return 0;
  if (last < 0) return Math.floor(draw * count);
  const index = Math.floor(draw * (count - 1));
  return index >= last ? index + 1 : index;
}
export function timing(mode: Mode, pace: number, running: boolean) {
  const speed = pace * (running ? 2 : 1);
  return { rate: mode === "loop" ? speed : 1, interval: mode === "steps" ? 500 / speed : 0 };
}

export interface Audition extends FootstepTrial {
  tune(volume: number, pace: number): void;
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
