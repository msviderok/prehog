import type { CurrentScene, Layout, LayoutKey, Snapshot } from '../../engine-bridge/layout-types'
import type { Doc } from '../_generated/dataModel'

// The Experience scene was called `tour`. Until `migrations.ts` has run everywhere, stored rows can still say so.
// Nothing outside of this file and the migration should have to know.
export const OLD_SCENE = 'tour'
const OLD_ROUTE = '/_authed/tour/'
const ROUTE = '/_authed/experience/'

export type StoredScene = Doc<'game_user_state'>['scene']
export type StoredKey = Doc<'layout_live'>['key']
export type StoredSnapshot = Doc<'layout_live'>['snapshot']
type StoredX = Doc<'game_user_state'>['lastKnownXPosition']

export function currentKey(key: StoredScene): CurrentScene
export function currentKey(key: StoredKey): LayoutKey
export function currentKey(key: StoredKey): LayoutKey {
  return key === OLD_SCENE ? 'experience' : key
}

/** Pictures of the scene can be on any layout, e.g. pasted into another one. */
export function currentSnapshot(snapshot: StoredSnapshot): Snapshot {
  if (!('scene' in snapshot)) return snapshot
  const layout: Layout = {
    ...snapshot,
    scene: currentKey(snapshot.scene),
    elements: snapshot.elements.map((element) =>
      element.kind === 'asset' && element.routeId === OLD_ROUTE ? { ...element, routeId: ROUTE } : element,
    ),
  }
  return layout
}

/** Whether `currentSnapshot` would change anything. */
export const isOldSnapshot = (snapshot: StoredSnapshot) =>
  'scene' in snapshot &&
  (snapshot.scene === OLD_SCENE ||
    snapshot.elements.some((element) => element.kind === 'asset' && element.routeId === OLD_ROUTE))

export function currentXPositions(stored: StoredX): Partial<Record<CurrentScene, number>> | undefined {
  if (!stored) return undefined
  const { tour, ...positions } = stored
  return tour === undefined || positions.experience !== undefined ? positions : { ...positions, experience: tour }
}
