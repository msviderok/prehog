import { Howl, Howler } from 'howler'
import { SOUND_ENABLED } from './enabled'
import { createHoverWhooshLoop, createWhooshSound } from './whoosh'
import accept from './files/accept.m4a'
import call from './files/call.m4a'
import cancel from './files/cancel.webm'
import dial from './files/dial.m4a'
import end from './files/end.m4a'
import fire from './files/fire.webm'
import footstepsConcrete from './files/foley_footstep_concrete.webm'
import footstepsWood from './files/foley_footstep_carpet_sprite.webm'
import footstepsFloor from './files/footsteps_floor.webm'
import footstepsStone from './files/footsteps_stone.webm'
import matchSynth1 from './files/match_synth_1.webm'
import matchSynth2 from './files/match_synth_2.webm'
import oblivion_npc_piano from './files/oblpiano.mp3'
import pop1 from './files/pop_1.webm'
import pop3 from './files/pop_3.webm'
import reject from './files/reject.m4a'
import sciFiHoverHigh from './files/sci_fi_hover_high.webm'
import toggleOn from './files/toggle_on.webm'
import dramaticMusic from './files/dramatic_music.webm'

const VOLUME = 1

export type SoundsUI = keyof typeof SOUNDS.ui
export type SoundsUIType = {
  [K in keyof typeof SOUNDS.ui]: (typeof SOUNDS.ui)[K] & { _sprite: string[] }
}

function createSounds() {
  return {
    dial: new Howl({ src: dial, loop: true, volume: VOLUME }),
    call: new Howl({ src: call, loop: true, volume: VOLUME }),
    end: new Howl({ src: end, loop: false, volume: VOLUME }),
    reject: new Howl({ src: reject, loop: false, volume: VOLUME }),
    accept: new Howl({ src: accept, loop: false, volume: VOLUME }),
    music: {
      oblivion_npc_piano: new Howl({ src: oblivion_npc_piano, loop: true, volume: VOLUME }),
      dramatic: new Howl({ src: dramaticMusic, loop: false, volume: VOLUME }),
    },
    footsteps: {
      concrete: new Howl({ src: footstepsConcrete, loop: true, volume: 0.5 }),
      wood: new Howl({ src: footstepsWood, loop: true, volume: 0.5, rate: 2 }),
      floor: new Howl({ src: footstepsFloor, loop: true, volume: 0.5, rate: 0.2 }),
      stone: new Howl({ src: footstepsStone, loop: true, volume: 0.5, rate: 0.8 }),
    },
    effects: {
      // fire: new Howl({ src: fire, loop: true, volume: VOLUME * 0.1, rate: 1 }),
      fire: new Howl({ src: fire, loop: true, volume: VOLUME * 0, rate: 1 }),
      markerEnter: new Howl({ src: pop3, volume: VOLUME * 0.25, rate: 0.85 }),
      markerLeave: new Howl({ src: pop3, volume: VOLUME * 0.2, rate: 0.55 }),
      markerPop: new Howl({ src: pop1, volume: VOLUME * 0.35, rate: 1.15 }),
      teleportEnter: new Howl({ src: matchSynth1, volume: VOLUME * 0.4, rate: 1 }),
      teleportExit: new Howl({ src: matchSynth2, volume: VOLUME * 0.4, rate: 1.1 }),
      voidOpen: new Howl({ src: sciFiHoverHigh, volume: VOLUME * 0.3, rate: 1 }),
      tourAssetLift: createWhooshSound({ duration: 0.3, startFreq: 280, endFreq: 980, peakGain: 0.22, q: 0.9 }),
      tourAssetDrop: createWhooshSound({ duration: 0.26, startFreq: 820, endFreq: 240, peakGain: 0.18, q: 0.9 }),
      tourAssetHover: createHoverWhooshLoop({
        cycleSeconds: 2.2,
        baseFreq: 420,
        freqDepth: 200,
        baseGain: 0.14,
        gainDepth: 0.07,
        q: 1.1,
      }),
      tourAssetFlyIn: createWhooshSound({ duration: 0.38, startFreq: 320, endFreq: 1300, peakGain: 0.32, q: 0.85 }),
      tourAssetFlyOut: createWhooshSound({ duration: 0.34, startFreq: 1150, endFreq: 280, peakGain: 0.26, q: 0.85 }),
    },
    ui: {
      cancel: new Howl({ src: cancel, volume: VOLUME, rate: 1 }),
      keydown: new Howl({ src: toggleOn, volume: VOLUME * 0.3, rate: 1.5, sprite: { default: [100, 200] } }),
      keyup: new Howl({ src: toggleOn, volume: VOLUME * 0.3, rate: 1, sprite: { default: [150, 300] } }),
      carouselChangeSlideHorizontal: new Howl({ src: cancel, volume: VOLUME * 0.7, rate: 4 }),
      carouselChangeSlideVertical: new Howl({ src: cancel, volume: VOLUME * 0.7, rate: 3 }),
    },
  } as const
}

type SoundsMap = ReturnType<typeof createSounds>

const MUTE_STORAGE_KEY = 'prehog:debug-mute-all-sounds'

function loadInitialMuted(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

const globalSoundsHolder = globalThis as typeof globalThis & {
  __PREHOG_SOUNDS__?: SoundsMap
  __PREHOG_SOUNDS_MUTED__?: boolean
  __PREHOG_SOUNDS_MUTE_LISTENERS__?: Set<(muted: boolean) => void>
}
export const SOUNDS: SoundsMap = (globalSoundsHolder.__PREHOG_SOUNDS__ ??= createSounds())

const muteListeners = (globalSoundsHolder.__PREHOG_SOUNDS_MUTE_LISTENERS__ ??= new Set())
if (globalSoundsHolder.__PREHOG_SOUNDS_MUTED__ === undefined) {
  globalSoundsHolder.__PREHOG_SOUNDS_MUTED__ = loadInitialMuted()
}
if (typeof window !== 'undefined') {
  Howler.mute(isSoundsMuted())
}

export function isSoundsMuted(): boolean {
  return !SOUND_ENABLED || (globalSoundsHolder.__PREHOG_SOUNDS_MUTED__ ?? false)
}

export function setSoundsMuted(muted: boolean): void {
  globalSoundsHolder.__PREHOG_SOUNDS_MUTED__ = muted
  if (typeof window !== 'undefined') {
    Howler.mute(isSoundsMuted())
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, String(muted))
    } catch {
      // ignore storage errors
    }
  }
  for (const listener of muteListeners) {
    listener(isSoundsMuted())
  }
}

export function subscribeSoundsMuted(listener: (muted: boolean) => void): () => void {
  muteListeners.add(listener)
  return () => {
    muteListeners.delete(listener)
  }
}

const soundBaseRates = new WeakMap<object, number>()

export function getSoundBaseRate(sound: DebugSoundControllable): number {
  const cachedRate = soundBaseRates.get(sound)
  if (cachedRate !== undefined) return cachedRate

  // Howler updates its default rate when sprint playback changes it.
  const initialRate = readInitialRate(sound)
  soundBaseRates.set(sound, initialRate)
  return initialRate
}

export function setSoundVolume(sound: DebugSoundControllable, vol: number): void {
  if ('_volume' in sound) {
    ;(sound as { _volume: number })._volume = vol
  }
  sound.volume(vol)
}

export function setSoundRate(sound: DebugSoundControllable, rate: number): void {
  soundBaseRates.set(sound, rate)
  if ('_rate' in sound) {
    ;(sound as { _rate: number })._rate = rate
  }
  sound.rate(rate)
}

export interface DebugSoundControllable {
  volume: (val?: number) => unknown
  rate: (val?: number) => unknown
  play: (sprite?: string) => unknown
  stop: () => unknown
  playing: () => boolean
}

export interface DebugSoundEntry {
  id: string
  group: 'Effects' | 'UI' | 'Footsteps' | 'Music' | 'Calls'
  label: string
  sound: DebugSoundControllable
  defaultVolume: number
  defaultRate: number
  sprite?: string
  isLoop?: boolean
}

function readInitialVolume(sound: DebugSoundControllable): number {
  if ('_volume' in sound && typeof (sound as { _volume?: unknown })._volume === 'number') {
    return (sound as { _volume: number })._volume
  }
  const v = sound.volume()
  return typeof v === 'number' ? v : 1
}

function readInitialRate(sound: DebugSoundControllable): number {
  if ('_rate' in sound && typeof (sound as { _rate?: unknown })._rate === 'number') {
    return (sound as { _rate: number })._rate
  }
  const r = sound.rate()
  return typeof r === 'number' ? r : 1
}

function makeDebugEntry(
  id: string,
  group: DebugSoundEntry['group'],
  label: string,
  sound: DebugSoundControllable,
  opts?: { sprite?: string; isLoop?: boolean },
): DebugSoundEntry {
  return {
    id,
    group,
    label,
    sound,
    defaultVolume: readInitialVolume(sound),
    defaultRate: readInitialRate(sound),
    sprite: opts?.sprite,
    isLoop: opts?.isLoop,
  }
}

export const DEBUG_SOUND_ENTRIES: DebugSoundEntry[] = [
  // Effects
  makeDebugEntry('effects.markerEnter', 'Effects', 'markerEnter', SOUNDS.effects.markerEnter),
  makeDebugEntry('effects.markerLeave', 'Effects', 'markerLeave', SOUNDS.effects.markerLeave),
  makeDebugEntry('effects.markerPop', 'Effects', 'markerPop', SOUNDS.effects.markerPop),
  makeDebugEntry('effects.teleportEnter', 'Effects', 'teleportEnter', SOUNDS.effects.teleportEnter),
  makeDebugEntry('effects.teleportExit', 'Effects', 'teleportExit', SOUNDS.effects.teleportExit),
  makeDebugEntry('effects.voidOpen', 'Effects', 'voidOpen', SOUNDS.effects.voidOpen),
  makeDebugEntry('effects.tourAssetLift', 'Effects', 'tourAssetLift', SOUNDS.effects.tourAssetLift),
  makeDebugEntry('effects.tourAssetDrop', 'Effects', 'tourAssetDrop', SOUNDS.effects.tourAssetDrop),
  makeDebugEntry('effects.tourAssetHover', 'Effects', 'tourAssetHover', SOUNDS.effects.tourAssetHover, {
    isLoop: true,
  }),
  makeDebugEntry('effects.tourAssetFlyIn', 'Effects', 'tourAssetFlyIn', SOUNDS.effects.tourAssetFlyIn),
  makeDebugEntry('effects.tourAssetFlyOut', 'Effects', 'tourAssetFlyOut', SOUNDS.effects.tourAssetFlyOut),
  makeDebugEntry('effects.fire', 'Effects', 'fire', SOUNDS.effects.fire, { isLoop: true }),
  // UI
  makeDebugEntry('ui.cancel', 'UI', 'cancel', SOUNDS.ui.cancel),
  makeDebugEntry('ui.keydown', 'UI', 'keydown', SOUNDS.ui.keydown, { sprite: 'default' }),
  makeDebugEntry('ui.keyup', 'UI', 'keyup', SOUNDS.ui.keyup, { sprite: 'default' }),
  makeDebugEntry('ui.carouselH', 'UI', 'carouselH', SOUNDS.ui.carouselChangeSlideHorizontal),
  makeDebugEntry('ui.carouselV', 'UI', 'carouselV', SOUNDS.ui.carouselChangeSlideVertical),
  // Footsteps
  makeDebugEntry('footsteps.concrete', 'Footsteps', 'concrete', SOUNDS.footsteps.concrete, { isLoop: true }),
  makeDebugEntry('footsteps.wood', 'Footsteps', 'wood', SOUNDS.footsteps.wood, { isLoop: true }),
  makeDebugEntry('footsteps.floor', 'Footsteps', 'floor', SOUNDS.footsteps.floor, { isLoop: true }),
  makeDebugEntry('footsteps.stone', 'Footsteps', 'stone', SOUNDS.footsteps.stone, { isLoop: true }),
  // Music
  makeDebugEntry('music.oblivion', 'Music', 'oblivion_piano', SOUNDS.music.oblivion_npc_piano, { isLoop: true }),
  makeDebugEntry('music.dramatic', 'Music', 'dramatic', SOUNDS.music.dramatic),
  // Calls
  makeDebugEntry('dial', 'Calls', 'dial', SOUNDS.dial, { isLoop: true }),
  makeDebugEntry('call', 'Calls', 'call', SOUNDS.call, { isLoop: true }),
  makeDebugEntry('accept', 'Calls', 'accept', SOUNDS.accept),
  makeDebugEntry('reject', 'Calls', 'reject', SOUNDS.reject),
  makeDebugEntry('end', 'Calls', 'end', SOUNDS.end),
]
