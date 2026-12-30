import { SCENE } from '@/lib/constants'
import { createSignal } from 'solid-js'
import type { Layout, Point } from './scene-geometry'

/** The encounters on the street that lead to the other scenes. */
const DOORS = { experience: 'experience', application: 'application', pet: 'pet', personal: 'personal' } as const
const GAP = 260

export type Board = Record<CurrentScene, Point>

/** Where the scenes lie on the engine's board, in scene px. The street is on top, the others start below their doors. */
export function arrangeBoard(street: Pick<Layout, 'elements'> | undefined): Board {
  const { width, height } = SCENE.main
  const rows = (Object.keys(DOORS) as (keyof typeof DOORS)[])
    .map((scene) => {
      const door = street?.elements.find((one) => one.kind === 'encounter' && one.encounter === DOORS[scene])
      return { scene, x: Math.round(((door?.x ?? 0) * width) / 100) }
    })
    .sort((a, b) => a.x - b.x)
  const board = { main: { x: 0, y: 0 } } as Board
  rows.forEach(({ scene, x }, row) => (board[scene] = { x, y: (row + 1) * (height + GAP) }))
  return board
}

/** There as soon as the engine has drawn the scenes. It stays the same while somebody moves a door. */
export const [board, setBoard] = createSignal<Board>()
