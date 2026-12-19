import type { Component, JSX } from 'solid-js'
import type { AssetElement, EncounterElement } from './scene-geometry'

export type EncounterRegistry = Readonly<Record<string, Component<EncounterElement>>>

export type Behaviour = {
  encounter?: string
  highlight?: boolean
  class?: (element: AssetElement, active: boolean) => string
  style?: JSX.CSSProperties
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
