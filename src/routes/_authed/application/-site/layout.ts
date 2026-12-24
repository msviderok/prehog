import { EVENT_MARKER_SIZE, PLAYER_HITBOX_SIZE, SCENE } from '../../../../lib/constants'
import type { AssetElement, EncounterElement, Layout, Rect } from '../../../../../engine-bridge/layout-types'
import { CUTS, footOf, TOWER, type CutName } from './cuts'

const { width: W, height: H } = SCENE.application
const px = (x: number) => (x * 100) / W
const py = (y: number) => (y * 100) / H
const routeId = '/_authed/application/'

/** What nobody can walk through, in px of the piece: left, top, right, bottom. */
const SOLID: Partial<Record<CutName, [number, number, number, number]>> = {
  waver: [50, 232, 210, 256],
  barrier: [0, 330, 839, 374],
  drill: [150, 470, 940, 552],
  truck_body: [60, 780, 1450, 838],
  foreman: [10, 490, 850, 535],
  pile: [0, 330, 590, 385],
  placard: [10, 262, 180, 296],
  back_hog: [20, 218, 200, 250],
}

/** Every piece carries its whole picture's place. What is drawn of it is up to its behaviour. */
function at(
  id: string,
  cut: CutName,
  left: number,
  top: number,
  scale: number,
  more: Partial<AssetElement>,
): AssetElement {
  const { box, size, routeId, asset } = CUTS[cut]
  const [x0, y0, x1] = box as [number, number, number]
  return {
    kind: 'asset',
    id,
    routeId,
    asset,
    x: px(left - (more.flipX ? size[0]! - x1 : x0) * scale),
    y: py(top - y0 * scale),
    scale,
    behaviour: `cut:${cut}`,
    shadow: { enabled: false },
    plane: 'backdrop',
    ...more,
  }
}

/** Stands on the ground at `foot`, with its middle at `middle`. */
export function stand(
  id: string,
  cut: CutName,
  middle: number,
  foot: number,
  scale: number,
  more: Partial<AssetElement> = {},
): AssetElement {
  const [x0, , x1] = CUTS[cut].box as [number, number, number]
  const left = middle - ((x1 - x0) * scale) / 2
  const top = foot - footOf(cut) * scale
  const solid = SOLID[cut]
  const rect = solid && {
    x1: px(left + solid[0] * scale),
    x2: px(left + solid[2] * scale),
    y1: py(top + solid[1] * scale),
    y2: py(top + solid[3] * scale),
  }
  return at(id, cut, left, top, scale, {
    plane: 'floor',
    depthY: py(foot),
    ...(rect && { obstacle: { box: 'drawn', rect } }),
    ...more,
  })
}

function encounter(key: string, x: number, y: number): EncounterElement {
  const { width, height } = EVENT_MARKER_SIZE
  const trigger: Rect = { x1: px(x - width), x2: px(x + width), y1: py(y - height), y2: py(y + height) }
  return { kind: 'encounter', id: `encounter-${key}`, encounter: key, x: px(x), y: py(y), trigger }
}

const back = (id: string, asset: string, x: number, y: number, more: Partial<AssetElement>): AssetElement => ({
  kind: 'asset',
  id,
  routeId,
  asset,
  x: px(x),
  y: py(y),
  scale: 1,
  plane: 'backdrop',
  ...more,
})

const row = (count: number) => Array.from({ length: count }, (_, index) => index)
const PILLARS = 13
const edge = (PLAYER_HITBOX_SIZE.width * 50) / W

const backdrop: AssetElement[] = [
  back('background', 'BG.png', 0, 0, { width: W, height: H }),
  back('town', 'bg_town.png', 0, 0, {
    width: W,
    height: 420,
    tile: px(768),
    repeat: 'x',
    opacity: 0.8,
    blur: 0.7,
    hue: 230,
  }),
  ...row(15).map((index) =>
    back(`upper-scaffold-${index}`, 'c_asset_wide.png', -77 + index * 268.8, 47, { stretchY: 1.3, opacity: 0.8 }),
  ),
  ...row(PILLARS + 1).map((index) =>
    back(`pillar-${index}`, 'pilar.png', 32 + (index * (W - 64)) / PILLARS - 240, 190, {
      width: 480,
      rotate: -90,
      repeat: 'x',
      sepia: 1,
    }),
  ),
  back('upper-beam', 'pilar.png', -96, 11, { width: W + 192, repeat: 'x', sepia: 1 }),
  back('lower-beam', 'pilar.png', -192, -22, { width: W + 384, repeat: 'x', sepia: 1 }),
]

export const TOWER_AT = { x: 1990, foot: 722 }
const solidTower: Rect = {
  x1: px(TOWER_AT.x + 4 * TOWER.scale),
  x2: px(TOWER_AT.x + 216 * TOWER.scale),
  y1: py(TOWER_AT.foot - 24 * TOWER.scale),
  y2: py(TOWER_AT.foot),
}

export const layout: Layout = {
  scene: 'application',
  floor: { left: edge, right: 100 - edge, top: 58, bottom: 92 },
  spawn: { x: px(300), y: py(800) },
  elements: [
    ...backdrop,
    // The gate. The picture ends on the left of its platform, so that stays at the edge of the site.
    at('platform_l', 'platform_l', 0, 357, 0.8, {}),
    at('plank_hog', 'plank_hog', 214, 206, 0.8, {}),
    stand('waver', 'waver', 392, 738, 0.9),
    encounter('exit', 120, 906),
    encounter('gate', 572, 838),
    // The one real gap, fenced off for everybody to see.
    stand('plot', 'barrier', 880, 720, 0.38),
    stand('plot-cone-1', 'cone', 690, 738, 0.56),
    stand('plot-cone-2', 'cone', 1066, 734, 0.56),
    encounter('plot', 862, 806),
    // Who knows the ways around here.
    stand('sign', 'placard', 1230, 746, 0.92),
    encounter('sign', 1254, 846),
    stand('dig-spot', 'mound', 1010, 1034, 0.9, { behaviour: 'cut:dig-spot' }),
    encounter('spot', 1010, 966),
    // The dig, with cones that stand around the hole.
    stand('driller', 'drill', 1690, 762, 0.5),
    stand('cone-1', 'cone', 1436, 798, 0.62),
    stand('cone-2', 'cone', 1892, 678, 0.56),
    encounter('dig', 1526, 866),
    ...[
      [1300, 1010],
      [1394, 1040],
      [1492, 1016],
    ].map(([x, y], index) => stand(`kick-${index + 1}`, 'cone', x!, y!, 0.62, { behaviour: 'cut:kick-cone' })),
    // What is being built. The ladder leans on its left leg, next to the signs.
    {
      ...back('tower', 'c_asset_normal.png', TOWER_AT.x, TOWER_AT.foot - 336 * TOWER.scale, {
        scale: TOWER.scale,
        behaviour: 'cut:tower',
        shadow: { enabled: false },
        obstacle: { box: 'drawn', rect: solidTower },
      }),
      plane: 'floor',
      depthY: py(TOWER_AT.foot),
    },
    stand('ladder', 'ladder', TOWER_AT.x - 2, 738, 1.42, { depthY: py(739) }),
    encounter('tower', 2128, 0),
    stand('pile', 'pile', 2130, 1062, 0.46),
    encounter('pile', 1910, 962),
    // The delivery. The hoist hangs from the beams, and what falls from it has something to say.
    at('hoist', 'hoist', 2270, 8, 0.37, {}),
    encounter('crane', 2420, 958),
    stand('truck', 'truck_body', 2800, 756, 0.44),
    encounter('truck', 2550, 852),
    stand('wheel', 'wheel', 2890, 1000, 0.52),
    stand('dirt', 'mound', 3250, 1044, 1, { flipX: true }),
    stand('cone-3', 'cone', 3110, 1034, 0.62),
    stand('meeting', 'back_hog', 3226, 744, 0.95),
    encounter('meeting', 3170, 832),
    // The office. The picture ends on the right of its platform.
    at('platform_r', 'platform_r', 3313, 204, 0.8, {}),
    stand('foreman', 'foreman', 3624, 838, 0.52),
    encounter('office', 3352, 900),
  ],
}

const known = new WeakMap<Layout, Layout>()

/**
 * Layouts of the site that were saved before the crew had something to say. They are replaced on the way in, for the
 * game and the engine editor alike, and the saved layout is never written to. Once a layout with the tower in it is
 * published, that one decides.
 */
export function withSite(saved: Layout): Layout {
  if (saved.elements.some((element) => element.kind === 'asset' && element.behaviour === 'cut:tower')) return saved
  // The same layout must stay the same object, or the game would start over on every read.
  let next = known.get(saved)
  if (!next) known.set(saved, (next = { ...layout }))
  return next
}
