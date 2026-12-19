import { encounter, levelLayout } from './data'

const geometry = levelLayout('personal', 8, 80, [])
export const exit = encounter('personal', 'go-back', { x: 5, y: geometry.spawn.y })
export const layout = { ...geometry, elements: [exit] }
