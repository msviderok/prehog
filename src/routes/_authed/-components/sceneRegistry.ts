import type { Component, JSX } from 'solid-js'
import type { AssetElement, EncounterElement } from './scene-geometry'

export type EncounterRegistry = Readonly<Record<string, Component<EncounterElement>>>

/** Who is talking. Coordinates are pixels in the element's own picture. */
export type Speaker = {
  /** The behaviour of the layout element they are part of. */
  piece: string
  name: string
  /** The middle of their head. */
  headX: number
  /** Silhouette, for someone painted into a bigger picture. Without it they are the whole picture. */
  outline?: string
}

/**
 * What a piece does while the player is at its encounter and the rest of the street is dark.
 * - `outline`: stays bright and gets a line around it.
 * - `bright`: stays bright. For signs, which light up by themselves.
 * - `parts`: goes dark, but the `parts` on it stay bright.
 * - `none`: goes dark like everything else.
 */
export type Light = 'outline' | 'bright' | 'parts' | 'none'

export type Behaviour = {
  encounter?: string
  /** `outline`, unless it says otherwise. */
  light?: Light
  class?: (element: AssetElement, active: boolean) => string
  style?: JSX.CSSProperties
  speaker?: Speaker
  parts?: Component<{ element: AssetElement; active: boolean }>
}

export type BehaviourRegistry = Readonly<Record<string, Behaviour>>

const warned = new Set<string>()
export function warnMissingEncounter(scene: CurrentScene, key: string) {
  if (!import.meta.env.DEV) return
  const label = `${scene}/${key}`
  if (warned.has(label)) return
  warned.add(label)
  console.warn(`Unregistered Encounter: ${label}`)
}
