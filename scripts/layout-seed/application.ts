import { SCENE } from '../../src/lib/constants'
import type { AssetElement, Layout } from '../../engine-bridge/layout-types'
import { encounter, floorEdges } from './data'
const stops = {
  door: { x: 10, y: 68 },
  values: { x: 22, y: 68 },
  role: { x: 34, y: 68 },
  requirements: { x: 58, y: 68 },
  nice: { x: 71, y: 82 },
}

const routeId = '/_authed/application/'
const sprite = (id: string, asset: string, x: number, y: number, scale: number, skew?: number): AssetElement => ({
  kind: 'asset',
  id,
  routeId,
  asset,
  x,
  y,
  scale,
  skew,
  plane: 'floor',
  obstacle: { box: 'sprite' },
})

const backdrop = (
  id: string,
  asset: string,
  x: number,
  y: number,
  props: Partial<
    Pick<
      AssetElement,
      | 'scale'
      | 'width'
      | 'height'
      | 'rotate'
      | 'skew'
      | 'repeat'
      | 'stretchY'
      | 'opacity'
      | 'blur'
      | 'hue'
      | 'sepia'
      | 'tile'
      | 'flipX'
    >
  > = {},
): AssetElement => ({ kind: 'asset', id, routeId, asset, x, y, scale: 1, plane: 'backdrop', ...props })

const floor = floorEdges('application', 58, 92)

export const layout: Layout = {
  scene: 'application',
  floor,
  spawn: { x: Math.max(floor.left, 1), y: 68 },
  elements: [
    backdrop('background', 'BG.png', 0, 0, { width: SCENE.application.width, height: SCENE.application.height }),
    backdrop('town', 'bg_town.png', 0, 0, {
      width: SCENE.application.width,
      height: 420,
      tile: 40,
      repeat: 'x',
      opacity: 0.8,
      blur: 0.7,
      hue: 230,
    }),
    ...[-4, 10, 24, 38, 52, 66, 80, 94].map((x) =>
      backdrop(`upper-scaffold-${x}`, 'c_asset_wide.png', x, 0, { stretchY: 1.3, opacity: 0.8 }),
    ),
    ...[-5, 10, 25, 40, 55, 70, 85, 100].map((x) =>
      backdrop(`pillar-${x}`, 'pilar.png', x - 80 / 19.2, 25 - 80 / 10.8, {
        width: 480,
        rotate: -90,
        repeat: 'x',
        sepia: 1,
      }),
    ),
    backdrop('upper-beam', 'pilar.png', -5, 1, { width: SCENE.application.width * 1.2, repeat: 'x', sepia: 1 }),
    backdrop('lower-beam', 'pilar.png', -10, -2, { width: SCENE.application.width * 1.2, repeat: 'x', sepia: 1 }),
    backdrop('rear-ladder', 'c_asset_ladder.png', 85, 18, { scale: 0.9, skew: 2 }),
    {
      ...sprite('hog_donotcross', 'hog_donotcross.png', 0, 20, 0.5),
      obstacle: { box: 'drawn', rect: { x1: 18 / 38.4, x2: 854 / 38.4, y1: 58, y2: 20 + 944 / 21.6 } },
    },
    backdrop('boxes', 'boxes.png', 60, 3.6, { scale: 0.3 }),
    backdrop('truck', 'hog_truck.png', 50, 21, { scale: 0.3 }),
    backdrop('rear-scaffold', 'c_asset_normal.png', 65, 28, { scale: 0.8 }),
    sprite('c_asset_normal_left', 'c_asset_normal.png', 30, 30, 0.9),
    sprite('c_asset_normal_right', 'c_asset_normal.png', 37.5, 30, 0.9),
    sprite('c_asset_ladder', 'c_asset_ladder.png', 33, 32, 0.9, -6),
    backdrop('hog-drill', 'hog_drill.png', 31, 13, { scale: 0.3, flipX: true, hue: 28 }),
    sprite('hog_noting', 'hog_noting.png', 74, 25, 0.55),
    ...Object.entries(stops).map(([id, point]) => encounter('application', id, point)),
  ],
}
