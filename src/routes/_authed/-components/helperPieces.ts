import type { AssetElement, Snapshot } from '../../../../engine-bridge/layout-types'
import { withSite } from '../application/-site/layout'

const piece = (
  id: string,
  name: string,
  asset: string,
  { x, y }: { x: number; y: number },
  place: Pick<AssetElement, 'plane' | 'obstacle'>,
): AssetElement => ({
  kind: 'asset',
  id,
  name,
  routeId: '/_authed/main/',
  asset,
  x,
  y,
  scale: 1.475,
  shadow: { enabled: false },
  ...place,
})

/** The hogs who explain the street. They stand in it like everything else, and what they say appears next to them. */
export const HELPER_PIECES: readonly AssetElement[] = [
  piece(
    'helper_wardrobe',
    'Wardrobe helper',
    'street_placard.png',
    { x: 24.94, y: 45.3 },
    {
      plane: 'floor',
      obstacle: { box: 'drawn', rect: { x1: 25.55, x2: 28.24, y1: 79, y2: 86 } },
    },
  ),
  piece(
    'helper_wardrobe2',
    'Wardrobe 2 helper',
    'street_placard.png',
    { x: 55.24, y: 45.3 },
    {
      plane: 'floor',
      obstacle: { box: 'drawn', rect: { x1: 55.85, x2: 58.54, y1: 79, y2: 86 } },
    },
  ),
  piece(
    'helper_drawboard',
    'Drawboard helper',
    'street_painter.png',
    { x: 66.22, y: 65.9 },
    {
      plane: 'floor',
      obstacle: { box: 'drawn', rect: { x1: 66.6, x2: 70.98, y1: 96.6, y2: 99.2 } },
    },
  ),
  piece('helper_last_door', 'Last door helper', 'street_classroom.png', { x: 96.04, y: 38.9 }, { plane: 'backdrop' }),
]

const IDS = new Set(HELPER_PIECES.map(({ id }) => id))
const completed = new WeakMap<Snapshot, Snapshot>()

/**
 * Layouts of `main` that were saved before the helpers moved into the street don't have them. This adds them on the
 * way in, for the game and the engine editor alike, and never writes to the saved layout. The first draft saved in the
 * editor then contains all of them, and from there on it decides: a layout with any helper in it is left alone.
 */
export function withHelperPieces<S extends Snapshot>(snapshot: S): S {
  if (!('scene' in snapshot)) return snapshot
  if (snapshot.scene === 'application') return withSite(snapshot) as S
  if (snapshot.scene !== 'main') return snapshot
  if (
    snapshot.elements.some(
      (element) => IDS.has(element.id) || (element.kind === 'asset' && IDS.has(element.behaviour ?? '')),
    )
  )
    return snapshot
  // The same layout must stay the same object, or the game would start over on every read.
  let next = completed.get(snapshot)
  if (!next) completed.set(snapshot, (next = { ...snapshot, elements: [...snapshot.elements, ...HELPER_PIECES] }))
  return next as S
}
