import { api } from '@/convex/api'
import { PLAYER_SIZE, SCENE } from '@/lib/constants'
import { assets, type RouteAsset } from '@/routeAssets.gen'
import type { ConvexClient } from 'convex/browser'
import { createRenderEffect, createRoot } from 'solid-js'
import type { LayoutBackend, LayoutHost } from '../../../../engine-bridge/layout'
import type { AssetElement, CurrentScene } from '../../../../engine-bridge/layout-types'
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
      return live && { ...live, snapshot: withHelperPieces(live.snapshot) }
    },
    async state(key) {
      const { draft, head } = await client.query(publishing.state, { key })
      return { draft: draft && { ...draft, snapshot: withHelperPieces(draft.snapshot) }, head }
    },
    async history(key, before) {
      const rows = await client.query(publishing.history, { key, ...(before === undefined ? {} : { before }) })
      return rows.map(({ summary, changes, ...row }) => ({
        ...row,
        summary: changes ?? (summary.kind === 'layout' ? `${summary.elementCount} elements` : 'Perspective'),
      }))
    },
    async revision(key, revision) {
      const past = await client.query(publishing.revision, { key, revision })
      return past ? withHelperPieces(past.snapshot) : null
    },
    saveDraft: (key, snapshot, expectedDraft, expectedHead) =>
      client.mutation(publishing.saveDraft, {
        key,
        snapshot,
        expectedDraft,
        ...(expectedHead !== undefined && { expectedHead }),
      }),
    publish: (key, expectedDraft, expectedHead, description) =>
      client.mutation(publishing.publish, {
        key,
        expectedDraft,
        expectedHead,
        confirmed: true,
        ...(description && { description }),
      }),
    upload: (bytes, credit, footprint) => client.action(api.layoutUpload.upload, { bytes, credit, footprint }),
    uploads: () => client.query(api.layoutUploads.used, {}),
  }
}

export function layoutSurface(
  game: GameState,
  player: Pick<GlobalState['player'], 'x' | 'y'>,
) {
  const current = () => game.renderedLayout()
  const root = () => document.querySelector<HTMLElement>('[data-scene]')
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
    scene: () => current()?.layout.snapshot.scene ?? game.currentScene(),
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
    dimensions: () => SCENE[current()?.layout.snapshot.scene ?? game.currentScene()],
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
      for (const node of document.elementsFromPoint(x, y)) {
        const target = node.closest<HTMLElement>('[data-layout-id]')
        const id = target?.dataset.layoutId
        if (!target || !id || skip.has(id) || hits.has(id) || !layout.elements.some((element) => element.id === id))
          continue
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
      const viewport = root()?.closest('[data-viewport]')?.getBoundingClientRect()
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
    /** Every Player's collision foot box in Scene percent; `me` marks the local Player. */
    players() {
      const revisions = current()
      if (!revisions) return []
      const cache = game.scene(revisions.layout.snapshot.scene)
      const { geometry } = cache.static
      const others = [...cache.nodes.byType('player').values()].map(({ data }) => ({
        me: false,
        foot: { x: data.x, y: data.y },
        rect: geometry.footBox(data),
      }))
      if (revisions.layout.snapshot.scene !== game.currentScene()) return others
      const foot = { x: player.x, y: player.y }
      return [...others, { me: true, foot, rect: geometry.footBox(foot) }]
    },
    ghost: () => ({
      src: ghost,
      width: (100 * PLAYER_SIZE.width) / SCENE[host.scene()].width,
      height: (100 * PLAYER_SIZE.height) / SCENE[host.scene()].height,
    }),
  }
}
