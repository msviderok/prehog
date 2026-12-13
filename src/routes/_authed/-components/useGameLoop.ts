import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { INTERPOLATION_DELAY_MS } from '@/lib/constants'
import { createRAFLoop } from '@/lib/createRAFLoop'
import { useSingleFlightMutation } from '@/lib/useSingleFlightMutation'
import { clamp, fastRound, lerp } from '@/lib/utils'
import { useMutation } from 'convex-solidjs'
import { createRenderEffect, on, onMount } from 'solid-js'
import { useGlobalState } from './GlobalStateContext'

export function useGameLoop() {
  const { player, scene, gameState, popover, touchPhysics } = useGlobalState()
  const sendBatch = useMutation(api.gameState.sendMyBatch)
  const updateMyPosition = useSingleFlightMutation(api.gameState.updateMyPosition)
  let eventBatch: Doc<'game_event_batches'>['batch'] = []
  let sceneCache: SceneCache

  createRenderEffect(
    on(
      () => gameState.sceneCacheForGameLoop(),
      (currentSceneCache) => {
        sceneCache = currentSceneCache
      },
    ),
  )

  createRAFLoop(() => true, {
    autostart: true,
    fn: (_timestamp, dt, samplingTick, batchingTick, msSinceBatchStart, debugTick, offlinePositionUpdateTick) => {
      if (player.__gameloop.paused) return
      movePlayerAndCamera(dt)
      moveOtherPlayers()

      if (samplingTick) sampling(msSinceBatchStart)
      if (batchingTick) batching()
      if (debugTick) debugging()

      processMyOfflineMovement(offlinePositionUpdateTick)
      checkCollisions()
      popover.updatePosition?.(_timestamp)

      player.ref?.setAttribute('content', `${fastRound(player.x)}`)
    },
  })

  onMount(() => {
    window.addEventListener('beforeunload', () => {
      void updatePos()
    })
  })

  function updatePos() {
    // console.log('ℹ️ Update my position', player.x)
    void updateMyPosition.mutate({ x: player.x })
  }

  function movePlayerAndCamera(dt: number) {
    if (player.__gameloop.isHijacked) return
    if (sceneCache.static.floor) {
      player.floorStep(dt * touchPhysics.settings().basePxPerSec, sceneCache)
      scene.centerCameraAtPlayer(player, sceneCache)
      return
    }
    const velocity = player.__gameloop.direction * player.__gameloop.speed * dt
    const distanceThisFrameWU = (velocity * touchPhysics.settings().basePxPerSec) / sceneCache.static.worldUnitX

    player.updatePosition(
      clamp(sceneCache.static.walkableMinX, player.x + distanceThisFrameWU, sceneCache.static.walkableMaxX),
      sceneCache,
    )

    scene.centerCameraAtPlayer(player, sceneCache)
  }

  function moveOtherPlayers() {
    const renderTime = Date.now() - INTERPOLATION_DELAY_MS
    for (const otherPlayer of sceneCache.nodes.byType('player').values()) {
      const batch = otherPlayer.data.batchQueue
      if (batch.length < 2) continue

      while (batch.length > 2 && batch[1]!.t <= renderTime) batch.shift()

      const a = batch[0]!
      const b = batch[1]!
      const alpha = Math.max(0, Math.min(1, (renderTime - a.t) / (b.t - a.t)))
      otherPlayer.data.x = lerp(a.x, b.x, alpha)
      otherPlayer.hitbox.x1 = otherPlayer.data.x - sceneCache.static.playerHalfWidth
      otherPlayer.hitbox.x2 = otherPlayer.data.x + sceneCache.static.playerHalfWidth
      const otherPlayerPaintX = Math.round(otherPlayer.data.x * sceneCache.static.worldUnitX)
      otherPlayer.data.ref?.style.setProperty('--tx', `calc(${otherPlayerPaintX}px + var(--scene-tx, 0px))`)
    }
  }

  function sampling(msSinceBatchStart: number) {
    if (player.__gameloop.shouldSendBatches && player.__gameloop.direction !== 0) {
      eventBatch.push({ type: 'move', x: player.x, t: msSinceBatchStart })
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

    player.ref?.style.setProperty('--collided', collided ? '1' : '0')
  }
}

function collisionDetected(a: Hitbox, b: Hitbox) {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1
}
