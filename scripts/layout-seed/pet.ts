import { SCENE } from '../../src/lib/constants'
import { encounter, levelLayout } from './data'

export const layout = levelLayout('pet', 1, 80, [
  {
    kind: 'asset',
    id: 'bg_pattern',
    routeId: '//',
    asset: 'bg_pattern.png',
    repeat: 'none',
    width: SCENE.pet.width,
    height: SCENE.pet.height,
    x: 0,
    y: 0,
    scale: 1,
    plane: 'backdrop',
  },
  encounter('pet', 'door', { x: 2, y: 91 }),
])
