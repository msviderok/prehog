/** The buildings of `main_v2.png` from left to right, in scene px. Continues them above the picture. */
export const BUILDINGS = [
  { x: 0, width: 442, wall: '#b45c4a', height: 170 },
  { x: 442, width: 901, wall: '#afbf9d', height: 250 },
  { x: 1343, width: 1083, wall: '#b4cbe9', height: 190 },
  { x: 2426, width: 960, wall: '#d6c0ff', height: 270 },
  { x: 3386, width: 959, wall: '#ffdba5', height: 205 },
  { x: 4345, width: 959, wall: '#d4a1aa', height: 240 },
  { x: 5304, width: 902, wall: '#a0c5e8', height: 180 },
  { x: 6206, width: 1209, wall: '#b45c4a', height: 265 },
  { x: 7415, width: 1022, wall: '#c68275', height: 160 },
  { x: 8437, width: 1348, wall: '#fce5d1', height: 225 },
] as const

/** Indoors nothing goes on past the edges, so the last color does. */
export const EDGES: Record<Exclude<CurrentScene, 'main'>, { above: string; below: string }> = {
  tour: { above: 'var(--ph-light-beige)', below: 'var(--ph-flooring)' },
  application: { above: '#c0dbff', below: '#7a6449' },
  pet: { above: 'white', below: 'white' },
  personal: { above: 'var(--ph-light-beige)', below: 'var(--ph-flooring)' },
}
