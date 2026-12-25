import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { INTERPOLATION_DELAY_MS } from '@/lib/constants'
import { createRAFLoop } from '@/lib/createRAFLoop'
import { guest } from '@/lib/guest'
import { useSingleFlightMutation } from '@/lib/useSingleFlightMutation'
import { lerp } from '@/lib/utils'
import { useMutation } from 'convex-solidjs'
import { createRenderEffect, on, onMount } from 'solid-js'
import { framing } from './framing/framing'
import { useGlobalState } from './GlobalStateContext'
import { paintPlayer } from './paintPlayer'
import type { Point } from './scene-geometry'

export function useGameLoop() {
  const { player, scene, gameState, popover, touchPhysics } = useGlobalState()
  const sendBatch = useMutation(api.gameState.sendMyBatch)
  const updateMyPosition = useSingleFlightMutation(api.gameState.updateMyPosition)
  const touchFirst = matchMedia('(hover: none) and (pointer: coarse)')
  let eventBatch: Doc<'game_event_batches'>['batch'] = []
  let sceneCache: SceneCache
  let lastSample: Point
  let paintedPlayer: HTMLElement | undefined
  let paintedCollided: boolean | undefined

  createRenderEffect(
    on(
      () => gameState.sceneCacheForGameLoop(),
      (currentSceneCache) => {
        sceneCache = currentSceneCache
        lastSample = { x: player.x, y: player.y }
        eventBatch = []
      },
    ),
  )

  createRAFLoop(() => true, {
    autostart: true,
    fn: (_timestamp, dt, samplingTick, batchingTick, msSinceBatchStart, debugTick, offlinePositionUpdateTick) => {
      const root = document.documentElement
      if (root.hasAttribute('data-engine') && !root.hasAttribute('data-engine-playing')) return
      const moved = framing.stepCover(dt)
      if (player.__gameloop.paused) {
        // The phone goes away while something else begins.
        if (moved && sceneCache === gameState.scene()) {
          player.updatePosition(player.x, sceneCache)
          scene.centerCameraAtPlayer(player, sceneCache)
        }
        return
      }
      movePlayerAndCamera(dt)
      moveOtherPlayers()

      if (root.hasAttribute('data-engine')) {
        eventBatch = []
        lastSample = { x: player.x, y: player.y }
        checkCollisions()
        popover.updatePosition?.(_timestamp)
        return
      }
      if (samplingTick) sampling(msSinceBatchStart)
      if (batchingTick) batching()
      if (debugTick) debugging()

      processMyOfflineMovement(offlinePositionUpdateTick)
      checkCollisions()
      popover.updatePosition?.(_timestamp)
    },
  })

  onMount(() => {
    window.addEventListener('beforeunload', () => {
      void updatePos()
    })
  })

  function updatePos() {
    if (guest.playing() || document.documentElement.hasAttribute('data-engine')) return
    void updateMyPosition.mutate({ x: player.x, y: player.y })
  }

  function movePlayerAndCamera(dt: number) {
    if (player.__gameloop.isHijacked) return
    const { basePxPerSec, mobileMod } = touchPhysics.settings()
    player.floorStep(dt * basePxPerSec * (touchFirst.matches ? mobileMod : 1), sceneCache)
    scene.centerCameraAtPlayer(player, sceneCache)
  }

  function moveOtherPlayers() {
    const renderTime = Date.now() - INTERPOLATION_DELAY_MS
    for (const otherPlayer of sceneCache.nodes.byType('player').values()) {
      const batch = otherPlayer.data.batchQueue
      if (!batch.length) continue
      while (batch.length > 1 && batch[1]!.t <= renderTime) batch.shift()

      const a = batch[0]!
      const b = batch[1] ?? a
      if (renderTime < a.t) continue
      const alpha = a.t === b.t ? 1 : Math.min(1, (renderTime - a.t) / (b.t - a.t))
      const { geometry, worldUnitX } = sceneCache.static
      const spawnY = geometry.spawn().y
      const { data, hitbox } = otherPlayer
      const point = geometry.move(
        {
          x: lerp(a.x, b.x, alpha),
          y: lerp(a.y ?? spawnY, b.y ?? spawnY, alpha),
        },
        { x: 0, y: 0 },
      )
      Object.assign(data, point)
      Object.assign(hitbox, geometry.footBox(data))
      paintPlayer(data.ref, data.slot, data, `${Math.round(data.x * worldUnitX)}px`, sceneCache.static)
    }
  }

  function sampling(msSinceBatchStart: number) {
    const { x, y } = player
    if (x === lastSample.x && y === lastSample.y) return
    lastSample = { x, y }
    if (player.__gameloop.shouldSendBatches) {
      eventBatch.push({ type: 'move', x, y, t: msSinceBatchStart })
    }
  }

  function batching() {
    if (player.__gameloop.shouldSendBatches && eventBatch.length > 0) {
      void sendBatch.mutate({ batch: eventBatch })
    }
    eventBatch = []
  }

  function debugging() {}

  function processMyOfflineMovement(offlinePositionUpdateTick: boolean) {
    if (player.__gameloop.shouldSendBatches === false) {
      if (offlinePositionUpdateTick) {
        updatePos()
      }
    }
  }

  function checkCollisions() {
    let collided = false
    for (const node of sceneCache.nodes.list.values()) {
      const nodeCollided = collisionDetected(player.__gameloop.hitbox, node.hitbox)
      if (node.collided() !== nodeCollided) node.setCollided(nodeCollided)
      if (nodeCollided) collided = true
    }

    if (player.ref === paintedPlayer && collided === paintedCollided) return
    paintedPlayer = player.ref
    paintedCollided = collided
    player.ref?.style.setProperty('--collided', collided ? '1' : '0')
  }
}

export function collisionDetected(a: Hitbox, b: Hitbox) {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1
}
