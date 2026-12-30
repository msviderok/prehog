/** The buildings of `main_v2.png` from left to right, in scene px. `height` is for the map. */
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

/**
 * Indoors nothing goes on past the edges, so the last color does. `end` is the right edge from top to bottom:
 * the wall, whatever runs along it, and the floor.
 */
export const EDGES: Record<Exclude<CurrentScene, 'main'>, { above: string; below: string; end: string }> = {
  experience: {
    above: '#907366',
    below: '#62605c',
    end: 'linear-gradient(#976b58 74.4%, #824b40 0 77.8%, #55372e 0 78.4%, #62605c 0)',
  },
  application: {
    above: '#c0dbff',
    below: '#7a6449',
    end: 'linear-gradient(#5f543f 5.7%, #7090cf 0 38.8%, #7a6449 0)',
  },
  pet: { above: 'transparent', below: 'transparent', end: 'var(--background)' },
  personal: { above: 'transparent', below: 'transparent', end: 'var(--background)' },
}
