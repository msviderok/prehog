import { api } from '@/convex/api'
import { PLAYER_SIZE, SCENE } from '@/lib/constants'
import { assets, type RouteAsset } from '@/routeAssets.gen'
import type { ConvexClient } from 'convex/browser'
import { createRenderEffect, createRoot, createSignal } from 'solid-js'
import type { LayoutBackend, LayoutHost } from '../../../../engine-bridge/layout'
import { scenes, type AssetElement } from '../../../../engine-bridge/layout-types'
import { board } from './board'
import type { GameState } from './GameState'
import { withHelperPieces } from './helperPieces'
import { sceneGeometry, sceneFootprint, type SpriteFootprints } from './scene-geometry'
import footprints from './scene-geometry/footprints.gen.json'
import ghost from '../-assets/skin_default_idle.png?url'

const catalog: Record<string, Record<string, RouteAsset>> = assets
const images = Object.entries(catalog).flatMap(([routeId, entries]) =>
  Object.values(entries).map(({ name, src, size }) => ({ routeId, name, src, ...size })),
)

export function layoutBackend(client: ConvexClient): LayoutBackend {
  const publishing = api.layoutPublishing
  return {
    dev: import.meta.env.DEV,
    async live(key) {
      const live = await client.query(publishing.live, { key })
      return live && withHelperPieces(live.snapshot)
    },
    save: (key, snapshot) => client.mutation(publishing.saveLive, { key, snapshot }),
    upload: (bytes, credit, footprint) => client.action(api.layoutUpload.upload, { bytes, credit, footprint }),
    uploads: () => client.query(api.layoutUploads.used, {}),
  }
}

export function layoutSurface(game: GameState, player: Pick<GlobalState['player'], 'x' | 'y'>) {
  /** The one that is edited. The player can be in another. */
  const [active, setActive] = createSignal(game.liveScene())
  const current = () => game.layoutOf(active())
  const root = (scene = active()) =>
    document.querySelector<HTMLElement>(scene === game.liveScene() ? '[data-scene]' : `[data-board-scene="${scene}"]`)
  const find = (id: string) => root()?.querySelector<HTMLElement>(`[data-layout-id="${CSS.escape(id)}"]`)
  function locked() {
    const layout = current()?.layout.snapshot
    if (!layout) return []
    const { width, height } = SCENE[layout.scene]
    return layout.elements
      .filter(
        (element) =>
          element.kind === 'asset' &&
          element.plane === 'backdrop' &&
          element.x === 0 &&
          element.y === 0 &&
          element.width === width &&
          element.height === height,
      )
      .map(({ id }) => id)
  }

  const host: LayoutHost = {
    scene: active,
    onScene(cb) {
      return createRoot((dispose) => {
        createRenderEffect((previous?: CurrentScene) => {
          const next = host.scene()
          if (next !== previous) cb(next)
          return next
        })
        return dispose
      })
    },
    dimensions: () => SCENE[active()],
    frame() {
      const node = root()
      // Moves with the camera, both the game's and the editor's.
      return node?.offsetWidth ? node.getBoundingClientRect() : new DOMRect()
    },
    preview: (key, draft) => game.previewLayout(key, draft),
    elementsAt(x, y) {
      const hits = new Map<string, number>()
      const layout = current()?.layout.snapshot
      if (!layout) return []
      const skip = new Set(locked())
      const scene = root()
      for (const node of document.elementsFromPoint(x, y)) {
        const target = node.closest<HTMLElement>('[data-layout-id]')
        const id = target?.dataset.layoutId
        if (
          !target ||
          !id ||
          !scene?.contains(target) ||
          skip.has(id) ||
          hits.has(id) ||
          !layout.elements.some((element) => element.id === id)
        )
          continue
        // Some pieces paint only a part of their picture. The rest of the element is empty.
        const body = target.querySelector('[data-layout-body]')?.getBoundingClientRect()
        if (body && (x < body.left || x > body.right || y < body.top || y > body.bottom)) continue
        // elementsFromPoint can return DOM order inside a preserve-3d scene.
        // LayoutAsset writes the rendered depth (including active backdrops) to translate.
        const z = target.style.translate.split(' ')[2]
        hits.set(id, z ? Number.parseFloat(z) : 0)
      }
      return [...hits].sort((a, b) => b[1] - a[1]).map(([id]) => id)
    },
    registry: () => game.layoutRegistry(host.scene()),
    images: () => images,
    previewFootprint(asset, source) {
      const sprite = source.footprint
        ? { width: source.width, height: source.height, rect: source.footprint }
        : (footprints as SpriteFootprints)[asset.routeId]?.[asset.asset]
      return sprite ? sceneFootprint(sprite, asset, host.dimensions()) : null
    },
    footprint(id) {
      const revisions = current()
      const layout = revisions?.layout.snapshot
      if (!layout || !revisions) return null
      const elements = layout.elements.map((element) =>
        element.kind === 'asset' && element.id === id ? { ...element, obstacle: { box: 'sprite' as const } } : element,
      )
      return sceneGeometry({ ...layout, elements }, revisions.perspective.snapshot, footprints).footprint(id)
    },
    locked,
    footY(asset: AssetElement) {
      const revisions = current()
      const size = asset.upload
        ? { width: asset.upload.width, height: asset.upload.height }
        : catalog[asset.routeId]?.[asset.asset]?.size
      return revisions && size
        ? game.scene(revisions.layout.snapshot.scene).static.geometry.assetFootY(asset, size)
        : asset.y
    },
  }
  return {
    host,
    clip() {
      const viewport = root(game.liveScene())?.closest('[data-viewport]')?.getBoundingClientRect()
      const frame = document.querySelector('[data-game-frame]')?.getBoundingClientRect()
      if (!viewport || !frame) return new DOMRect()
      const left = Math.max(viewport.left, frame.left)
      const top = Math.max(viewport.top, frame.top)
      return new DOMRect(
        left,
        top,
        Math.max(0, Math.min(viewport.right, frame.right) - left),
        Math.max(0, Math.min(viewport.bottom, frame.bottom) - top),
      )
    },
    bounds: (id: string) => find(id)?.getBoundingClientRect() ?? null,
    activate: setActive,
    scenes: () => {
      const places = board()
      return places ? scenes.map((scene) => ({ scene, ...places[scene], ...SCENE[scene] })) : []
    },
    /** Whoever is in the active Scene: their collision foot box in Scene percent. `me` marks the local Player. */
    players() {
      if (!current() || active() !== game.liveScene()) return []
      const { nodes, static: shape } = game.scene(active())
      const others = [...nodes.byType('player').values()].map(({ data }) => ({
        me: false,
        foot: { x: data.x, y: data.y },
        rect: shape.geometry.footBox(data),
      }))
      const foot = { x: player.x, y: player.y }
      return [...others, { me: true, foot, rect: shape.geometry.footBox(foot) }]
    },
    player: () => ({ scene: game.liveScene(), x: player.x, y: player.y }),
    ghost: () => ({
      src: ghost,
      width: (100 * PLAYER_SIZE.width) / SCENE[host.scene()].width,
      height: (100 * PLAYER_SIZE.height) / SCENE[host.scene()].height,
    }),
  }
}
