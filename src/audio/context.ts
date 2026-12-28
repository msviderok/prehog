import { createContext, useContext, type Accessor, type Setter } from 'solid-js'
import type { FootstepSettings } from './footsteps'

export interface FootstepSpatial {
  /** Normalized horizontal viewport position in `[-1, 1]` (`-1` left, `0` center, `+1` right). */
  panNormalized: number
  /** Normalized floor depth in `[0, 1]` (`0` far/top edge, `1` near/bottom edge). */
  depthT: number
}

export interface FootstepLiveReadout {
  volume: number
  pan: number
  depthT: number
}

export interface AudioManagerState {
  volume: Accessor<number>
  setVolume: Setter<number>
  bgMusic: Accessor<boolean>
  setBgMusic: Setter<boolean>
  setGuestSteps: Setter<{ walking: boolean; running: boolean; scene: CurrentScene }>
  footstepSettings: Accessor<FootstepSettings>
  updateFootstepSettings: (patch: Partial<FootstepSettings>) => void
  resetFootstepSettings: () => void
  setFootstepSpatial: (spatial: FootstepSpatial) => void
  getFootstepReadout: () => FootstepLiveReadout
}

export const AudioManagerContext = createContext<AudioManagerState>()

export function useAudioManager() {
  const ctx = useContext(AudioManagerContext)
  if (!ctx) throw new Error('useAudioManager must be used within an AudioManagerProvider')
  return ctx
}
