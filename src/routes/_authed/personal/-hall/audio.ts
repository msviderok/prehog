import { isSoundsMuted, subscribeSoundsMuted } from '@/audio'

const BASE_GAIN = 0.6

export function createAudio() {
  let AC: AudioContext | undefined, master: GainNode;
  const unsubMute = subscribeSoundsMuted((muted) => {
    if (AC && master && AC.state !== "closed") {
      master.gain.setValueAtTime(muted ? 0 : BASE_GAIN, AC.currentTime);
    }
  });
  function audio() {
    if (!AC) {
      AC = new (
        window.AudioContext ||
        (window as unknown as Window & { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext
      )();
      master = AC.createGain();
      master.gain.value = isSoundsMuted() ? 0 : BASE_GAIN;
      master.connect(AC.destination);
    }
    if (AC.state === "suspended") AC.resume();
    return AC;
  }
  let NB: AudioBuffer | undefined;
  function noiseBuf(a: AudioContext) {
    if (!NB) {
      NB = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
      const d = NB.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return NB;
  }
  function env(g: GainNode, t: number, peak: number, dur: number) {
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  }
  function blip(
    a: AudioContext,
    f: number,
    dur: number,
    type: OscillatorType = "triangle",
    vol = 0.2,
    at = 0,
  ) {
    const t = a.currentTime + at,
      o = a.createOscillator(),
      g = a.createGain();
    o.type = type;
    o.frequency.value = f;
    env(g, t, vol, dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function noise(
    a: AudioContext,
    dur: number,
    freq: number,
    vol: number,
    type: BiquadFilterType = "highpass",
    at = 0,
  ) {
    const t = a.currentTime + at,
      s = a.createBufferSource(),
      f = a.createBiquadFilter(),
      g = a.createGain();
    s.buffer = noiseBuf(a);
    f.type = type;
    f.frequency.value = freq;
    env(g, t, vol, dur);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + dur + 0.05);
  }
  function tone(a: AudioContext, f0: number, f1: number, dur: number, vol: number, at = 0) {
    const t = a.currentTime + at,
      o = a.createOscillator(),
      g = a.createGain();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, vol, dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  const VOICE = {
    kick: (a: AudioContext, at: number, v = 1) => tone(a, 150, 42, 0.45, 0.9 * v, at),
    snare: (a: AudioContext, at: number, v = 1) => {
      noise(a, 0.18, 1500, 0.5 * v, "bandpass", at);
      tone(a, 220, 160, 0.12, 0.3 * v, at);
    },
    hihat: (a: AudioContext, at: number, v = 1) => noise(a, 0.05, 7000, 0.3 * v, "highpass", at),
    crash: (a: AudioContext, at: number, v = 1) => noise(a, 1.3, 4500, 0.35 * v, "highpass", at),
    tom1: (a: AudioContext, at: number, v = 1) => tone(a, 260, 180, 0.35, 0.6 * v, at),
    tom2: (a: AudioContext, at: number, v = 1) => tone(a, 200, 130, 0.38, 0.6 * v, at),
    floor: (a: AudioContext, at: number, v = 1) => tone(a, 130, 80, 0.5, 0.7 * v, at),
  };
  const sfx = (fn: (a: AudioContext) => void) => {
    try {
      fn(audio());
    } catch {
      /* Optional browser audio. */
    }
  };
  return {
    audio,
    blip,
    noise,
    tone,
    VOICE,
    sfx,
    get context() {
      return AC;
    },
    close() {
      unsubMute();
      void AC?.close();
    },
  };
}
