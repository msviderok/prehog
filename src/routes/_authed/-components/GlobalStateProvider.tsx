import { SOUNDS } from '@/audio'
import { DebugPanel } from '@/components/game-ui/DebugPanel'
import { api } from '@/convex/api'
import {
  PLAYER_JUMP_END_ANIMATION_MS,
  PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS,
  PLAYER_JUMP_START_ANIMATION_MS,
  PLAYER_MARKER_FALL_ANIMATION_MS,
  PLAYER_MARKER_RISE_ANIMATION_MS,
  PLAYER_MARKER_VOID_CLOSE_MS,
  PLAYER_MARKER_VOID_OPEN_MS,
} from '@/lib/constants'
import { useStableQuery } from '@/lib/useStableQuery'
import { Dialog as DialogPrimitive } from '@msviderok/base-ui-solid/dialog'
import { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import { debounce } from '@solid-primitives/scheduled'
import { createHeldKeys, createHotkey } from '@tanstack/solid-hotkeys'
import { useBlocker } from '@tanstack/solid-router'
import { useClerk } from 'clerk-solidjs-tanstack-start'
import { useMutation, useQuery } from 'convex-solidjs'
import type { FunctionReturnType } from 'convex/server'
import {
  batch,
  createEffect,
  createMemo,
  createSignal,
  ErrorBoundary,
  on,
  onCleanup,
  Show,
  type ParentProps,
} from 'solid-js'
import { createRtcState } from '../../../lib/createRtcState'
import { GameState, getCameraOffset } from './GameState'
import { GlobalStateContext, useGlobalState } from './GlobalStateContext'
import { Loading } from './Loading'
import { useGameLoop } from './useGameLoop'
import { useWatchPresence } from './useWatchPresence'

type InitialState = FunctionReturnType<typeof api.gameState.getMyInitialState>

export function GameEngine(props: ParentProps) {
  const { data: myPlayerInitialState } = useQuery(api.gameState.getMyInitialState, {})
  const isMyPlayerStateLoaded = createMemo(() => myPlayerInitialState() !== undefined)

  return (
    <ErrorBoundary
      fallback={(err, _reset) => {
        console.log('🔴')
        console.error(err)
      }}
    >
      <Show when={isMyPlayerStateLoaded()} fallback={<Loading type="convex" />}>
        <GlobalStateProvider initialState={myPlayerInitialState()!}>{props.children}</GlobalStateProvider>
      </Show>
    </ErrorBoundary>
  )
}

function GlobalStateProvider(props: ParentProps<{ initialState: InitialState }>) {
  const rtc = createRtcState()
  const player = createPlayer(props.initialState, () => gameState)
  const popover = createPopover()
  const dialog = createDialog()
  const scene = createScene()
  const animations: GlobalState['animations'] = {
    enterMarker: async () => {},
    cancelEnterMarker: () => {},
    syncVoidGeometry: () => {},
    prepareExitMarker: () => {},
    exitMarker: async () => {},
  }
  const interaction = createInteraction({ player, dialog, animations })
  const { data: otherPlayersIds } = useStableQuery(api.users.listOnlineUsers, {}, { initialData: [] })
  const gameState = new GameState({
    globalState: { player, scene },
    initialState: props.initialState,
  })

  if (import.meta.hot) {
    import.meta.hot.on('vite:afterUpdate', () => {
      gameState.updateSceneCssVariables()
      // player.setLocked(false)
    })
  }

  return (
    <GlobalStateContext.Provider
      value={{
        gameState,
        scene,
        rtc,
        player,
        popover,
        dialog,
        interaction,
        otherPlayersIds,
        animations,
      }}
    >
      <DialogPrimitive.Root data-slot="dialog" modal="trap-focus" open={dialog.isOpen()} dismissible={false}>
        <PopoverPrimitive.Root open={popover.isOpen()}>
          <GameInnerImplementaion>
            {props.children}
            {/*<GameUI />*/}
            <Show when={import.meta.env.DEV}>
              <DebugPanel />
            </Show>
          </GameInnerImplementaion>
        </PopoverPrimitive.Root>
      </DialogPrimitive.Root>
    </GlobalStateContext.Provider>
  )
}

function GameInnerImplementaion(props: ParentProps) {
  useGameLoop()
  useWatchPresence()
  useKeyboardManager()
  useAnimationManager()

  useBlocker({
    enableBeforeUnload: false,
    shouldBlockFn: ({ action }) => {
      if (action === 'BACK' || action === 'FORWARD') return true
      return false
    },
  })

  return <>{props.children}</>
}

function createPlayer(initialState: InitialState, getGameState: () => GameState) {
  const clerk = useClerk()
  const isAdmin = createMemo(() => !!clerk()?.user?.publicMetadata?.isAdmin)
  const [hat, setHat] = createSignal<number>(initialState.hat)
  const [skin, setSkin] = createSignal(initialState.skin)
  const [isWalking, setIsWalking] = createSignal(false)
  const [isRunning, setIsRunning] = createSignal(false)
  const [direction, setDirection] = createSignal<MovementDirection>(0)
  const [facingDirection, setFacingDirection] = createSignal<FacingDirection>(initialState.direction)
  const [renderedSlotRef, setRenderedSlotRef] = createSignal<HTMLElement>()
  const [action, setAction] = createSignal<MyPlayerAction>('idle')
  const [locked, setLocked] = createSignal(false)
  const isJumping = createMemo(() => action().startsWith('jump-'))
  const autoWalkTo = createMovement(() => player, getGameState)
  const player: GlobalState['player'] = {
    autoWalkTo,
    x: 0,
    ref: undefined as any,
    renderedSlotRef,
    setRenderedSlotRef,
    isWalking,
    setIsWalking,
    isRunning,
    setIsRunning,
    isJumping,
    action,
    setAction,
    isAdmin,
    hat,
    setHat,
    skin,
    setSkin,
    direction,
    setDirection,
    facingDirection,
    isLocked: locked,
    setLocked,
    __gameloop: {
      tx: 0,
      direction: 0,
      speed: 1,
      hitbox: { x1: 0, x2: 0, y1: 0, y2: 0 },
      shouldSendBatches: false,
      isHijacked: false,
      lastPosition: null,
      paused: false,
    },
    setInitialData(data) {
      batch(() => {
        player.x = data.x
        setHat(data.hat)
        setSkin(data.skin)
        setDirection(0)
        setFacingDirection(data.direction)
      })
    },
    playAnimation: {
      jump() {
        player.setAction('jump-start')
        debounce(() => {
          player.setAction('jump-end')
          debounce(() => {
            player.setAction(player.isWalking() ? 'walk' : 'idle')
          }, PLAYER_JUMP_END_ANIMATION_MS)()
        }, PLAYER_JUMP_START_ANIMATION_MS)()
      },
    },
    updateTx(sceneCache) {
      player.__gameloop.tx = (player.x - getCameraOffset(player, sceneCache)) * sceneCache.static.worldUnitX
      player.ref?.style.setProperty('--tx', `${Math.round(player.__gameloop.tx)}px`)
    },
    updatePosition(newPlayerX, sceneCache) {
      player.x = newPlayerX
      player.__gameloop.hitbox.x1 = player.x - sceneCache.static.playerHalfWidth
      player.__gameloop.hitbox.x2 = player.x + sceneCache.static.playerHalfWidth
      this.updateTx(sceneCache)
    },
    updateForNewScene(sceneCache, lastKnownX) {
      player.x = lastKnownX ?? sceneCache.static.initialPositionOnSceneX ?? 0
      player.__gameloop.hitbox.y1 = sceneCache.static.playerHitboxY1
      player.__gameloop.hitbox.y2 = sceneCache.static.playerHitboxY2
      player.__gameloop.hitbox.x1 = sceneCache.static.initialPositionOnSceneX
      player.__gameloop.hitbox.x2 = sceneCache.static.initialPositionOnSceneX + sceneCache.static.playerWidth
      this.updateTx(sceneCache)
    },
  }

  createEffect(
    on(player.direction, (dir) => {
      player.__gameloop.direction = dir
      if (dir === -1) setFacingDirection('left')
      else if (dir === 1) setFacingDirection('right')
    }),
  )

  createEffect(
    on(player.isLocked, (isLocked) => {
      player.__gameloop.paused = isLocked
      player.__gameloop.isHijacked = isLocked
    }),
  )

  const { data: currentHat } = useQuery(api.gameState.getMyHat, {}, { initialData: initialState.hat })
  createEffect(
    on(currentHat, (h) => {
      if (h != null && h !== player.hat()) setHat(h)
    }),
  )

  const { data: currentSkin } = useQuery(api.gameState.getMySkin, {}, { initialData: initialState.skin })
  createEffect(
    on(currentSkin, (s) => {
      if (s != null && s !== player.skin()) setSkin(s)
    }),
  )

  const { data: shouldSendBatches } = useQuery(api.gameState.shouldSendRealTimeMovement, {}, { initialData: false })
  createEffect(
    on(shouldSendBatches, (shouldSend) => {
      player.__gameloop.shouldSendBatches = shouldSend!
    }),
  )

  return player
}

function createInteraction(props: Pick<GlobalState, 'player' | 'dialog' | 'animations'>) {
  const [hostRef, setHostRef] = createSignal<HTMLElement>()
  const [data, setData] = createSignal<InteractionData>({ type: 'idle' })
  const isInteractionActive = createMemo(() => data().type !== 'idle')

  const interaction: GlobalState['interaction'] = {
    hostRef,
    setHostRef,
    isActive: isInteractionActive,
    data,
    setData,
    start(initialData) {
      props.player.setLocked(true)
      setData(initialData)

      const root = document.documentElement
      switch (initialData.type) {
        case 'marker-enter': {
          void props.animations.enterMarker(initialData.nodeId, initialData.isDrama).then(() => {
            const current = data()
            if (current.type === 'marker-enter' && current.nodeId === initialData.nodeId) {
              props.dialog.open(initialData.nodeId)
            }
          })
          break
        }

        case 'scene-change': {
          root.classList.add('marker-enter')
          break
        }

        case 'narration': {
          root.dataset.activeNode = initialData.nodeId
          break
        }

        case 'dialog': {
          props.dialog.open(initialData.nodeId, 'black')
          root.dataset.activeNode = initialData.nodeId
          initialData.onStart()
          break
        }
      }
    },
    finish() {
      const root = document.documentElement
      const prevData = this.data()
      batch(() => {
        props.player.setLocked(false)
        props.player.setAction('idle')
        setData({ type: 'idle' })
        if (props.dialog.isOpen()) props.dialog.close()
        root.classList.remove('marker-enter', 'marker-enter-dramatic')
        delete root.dataset.markerEnterPhase
        delete root.dataset.activeNode
        SOUNDS.music.dramatic.stop()

        if (prevData.type === 'dialog') prevData.onFinish()
      })
    },
  }

  return interaction
}

function createPopover(): GlobalState['popover'] {
  const [activeNodeId, setActiveNodeId] = createSignal<string>()
  const [prevActiveNodeId, setPrevActiveNodeId] = createSignal<string>()
  const isOpen = createMemo(() => activeNodeId() != null)

  function setActiveNode(id: string | undefined) {
    batch(() => {
      setPrevActiveNodeId(activeNodeId())
      setActiveNodeId(id)
    })
  }

  return {
    isOpen,
    activeNodeId,
    prevActiveNodeId,
    setActiveNode,
  }
}

function createDialog(): GlobalState['dialog'] {
  const [activeNodeId, setActiveNodeId] = createSignal<string>()
  const [variant, setVariant] = createSignal<SceneryDialogVariant>('blue')
  return {
    ref: undefined as any,
    activeNodeId,
    isOpen: createMemo(() => activeNodeId() != null),
    variant,
    open(id, withVariant = 'blue') {
      setVariant(withVariant)
      return setActiveNodeId(id)
    },
    close() {
      return setActiveNodeId(undefined)
    },
  }
}

function createScene(): GlobalState['scene'] {
  const [viewportRef, setViewportRef] = createSignal<HTMLDivElement>()
  const scene: GlobalState['scene'] = {
    ref: null as unknown as HTMLElement,
    backgroundRef: null as unknown as HTMLElement,
    popupContainerRef: null as unknown as HTMLElement,
    elementsContainerRef: null as unknown as HTMLElement,
    viewportRef,
    setViewportRef,
    tx: 0,
    centerCameraAtPlayer(player: MyPlayer, sceneCache: SceneCache) {
      const cameraLeftX = getCameraOffset(player, sceneCache)
      scene.tx = cameraLeftX * sceneCache.static.worldUnitX
      scene.ref.style.setProperty('--scene-tx', `${-Math.round(scene.tx)}px`)
    },
  }
  return scene
}

function createMovement(getPlayer: () => MyPlayer, getGameState: () => GameState) {
  const updateIsWalking = useMutation(api.gameState.setIsWalking)
  const updateIsRunning = useMutation(api.gameState.setIsRunning)
  const updateDirection = useMutation(api.gameState.setDirection)

  let stopAutoWalk: (() => void) | undefined
  onCleanup(() => stopAutoWalk?.())

  function applyMovement(walking: boolean, running: boolean, direction: MovementDirection) {
    const player = getPlayer()
    const prevWalking = player.isWalking()
    const prevRunning = player.isRunning()
    const prevDirection = player.direction()

    batch(() => {
      player.setIsWalking(walking)
      player.setIsRunning(running)
      player.setDirection(direction)
      player.setAction(walking ? 'walk' : 'idle')
      player.__gameloop.speed = running ? 2 : 1
    })

    if (prevWalking !== walking) {
      void updateIsWalking.mutate({ isWalking: walking })
    }
    if (prevRunning !== running) {
      void updateIsRunning.mutate({ isRunning: running })
    }
    if (direction !== 0 && prevDirection !== direction) {
      void updateDirection.mutate({ direction })
    }
  }

  const heldKeys = createHeldKeys()
  createEffect(
    on(
      () => heldKeys(),
      (held) => {
        const activeEl = document.activeElement
        const isTypingInField =
          activeEl instanceof HTMLInputElement ||
          activeEl instanceof HTMLTextAreaElement ||
          (activeEl instanceof HTMLElement && activeEl.isContentEditable)
        if (getPlayer().isLocked() || isTypingInField) return

        const keys = new Set(held.map((k) => k.toLowerCase()))
        const left = keys.has('a') || keys.has('arrowleft')
        const right = keys.has('d') || keys.has('arrowright')
        const walking = left || right
        const running = keys.has('shift')
        const direction = left === right ? 0 : left ? -1 : 1

        if (stopAutoWalk) {
          if (!walking) return
          stopAutoWalk()
        }
        applyMovement(walking, running, direction)
      },
    ),
  )

  return async function autoWalkTo(x: number): Promise<void> {
    stopAutoWalk?.()
    const player = getPlayer()
    const gameState = getGameState()
    const scene = gameState.currentScene()
    const { walkableMinX, walkableMaxX } = gameState.scene(scene).static
    const target = Math.min(Math.max(x, walkableMinX), walkableMaxX)
    const distance = target - player.x
    if (Math.abs(distance) < 0.5 || player.isLocked()) return
    const direction = distance < 0 ? -1 : 1

    await new Promise<void>((resolve) => {
      let frame: number
      stopAutoWalk = () => {
        cancelAnimationFrame(frame)
        stopAutoWalk = undefined
        applyMovement(false, false, 0)
        resolve()
      }

      const poll = () => {
        if (gameState.currentScene() !== scene || player.isLocked() || (target - player.x) * direction <= 0) {
          stopAutoWalk?.()
          return
        }
        frame = requestAnimationFrame(poll)
      }

      applyMovement(true, Math.abs(distance) > 20, direction)
      frame = requestAnimationFrame(poll)
    })
  }
}

function useKeyboardManager(): void {
  const { player } = useGlobalState()

  createHotkey(
    'Space',
    () => {
      if (player.isJumping()) return
      let timeout: NodeJS.Timeout
      batch(() => {
        player.setAction('jump-start')
        timeout = setTimeout(() => {
          player.setAction('jump-end')
          clearTimeout(timeout)
          timeout = setTimeout(() => {
            player.setAction(player.isWalking() ? 'walk' : 'idle')
            clearTimeout(timeout)
          }, PLAYER_JUMP_END_ANIMATION_MS)
        }, PLAYER_JUMP_START_ANIMATION_MS)
      })
    },
    {
      requireReset: true,
      conflictBehavior: 'allow',
      get enabled() {
        const activeEl = document.activeElement
        const isTypingInField =
          activeEl instanceof HTMLInputElement ||
          activeEl instanceof HTMLTextAreaElement ||
          (activeEl instanceof HTMLElement && activeEl.isContentEditable)
        return player.isLocked() === false && !isTypingInField
      },
    },
  )
}

function readCssMs(prop: string, fallback: number): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(prop).trim()
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function readCssPx(prop: string, fallback: number): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(prop).trim()
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function useAnimationManager() {
  const { player, gameState, interaction, animations } = useGlobalState()
  let activeTimers: ReturnType<typeof setTimeout>[] = []
  let activeRafId: number | null = null
  let activeResolve: (() => void) | null = null

  function stopMotion() {
    for (const t of activeTimers) clearTimeout(t)
    activeTimers = []
    if (activeRafId != null) {
      cancelAnimationFrame(activeRafId)
      activeRafId = null
    }
  }

  function cleanupEnterMarker() {
    stopMotion()
    SOUNDS.music.dramatic.stop()
    const root = document.documentElement
    root.classList.remove('marker-enter', 'marker-enter-dramatic')
    delete root.dataset.markerEnterPhase
    if (player.ref) {
      player.ref.style.removeProperty('translate')
      player.ref.style.removeProperty('clip-path')
      player.ref.style.removeProperty('--tz')
    }
    player.setAction('idle')
    if (!interaction.isActive()) player.setLocked(false)
    const resolve = activeResolve
    activeResolve = null
    resolve?.()
  }

  function computeVoidGeometry(nodeId?: string) {
    const root = document.documentElement
    const sceneCache = gameState.scene(gameState.currentScene())
    const popoverNodes = sceneCache.nodes.byType('popover')
    const targetNode =
      (nodeId ? popoverNodes.get(nodeId) : undefined) ?? Array.from(popoverNodes.values()).find((n) => n.collided())
    const markerData = targetNode?.data.marker
    const dxPx = markerData != null ? Math.round((markerData.x - player.x) * sceneCache.static.worldUnitX) : 0

    const rootStyle = getComputedStyle(root)
    const voidScale = Number.parseFloat(rootStyle.getPropertyValue('--marker-void-scale')) || 1.5
    const markerWidthPx = sceneCache.static.eventMarkerRadius * 2 * sceneCache.static.worldUnitX
    const markerHeightPx = sceneCache.static.eventMarkerHeight * 2 * sceneCache.static.worldUnitY
    const voidWidthPx = markerWidthPx * voidScale
    const voidRyPx = Math.round((voidWidthPx / 2) * Math.sin((15 * Math.PI) / 180))
    const sideInsetPx = Math.max(0, Math.round((300 - voidWidthPx) / 2))

    const playerStandingBottomY = sceneCache.static.initialPositionOnSceneY * sceneCache.static.worldUnitY + 150
    const voidCenterY =
      markerData != null ? markerData.y * sceneCache.static.worldUnitY + markerHeightPx / 2 - 4 : playerStandingBottomY
    const voidClipY = voidCenterY + Math.round(voidRyPx * 0.2)
    const clipRyPx = Math.round(voidRyPx * 0.55)
    const clipBasePx = Math.round(playerStandingBottomY - voidClipY)

    return { dxPx, clipBasePx, clipRyPx, sideInsetPx }
  }

  function applyPlayerPose(
    el: HTMLElement | undefined,
    dx: number,
    dy: number,
    clipBasePx: number,
    sideInsetPx: number,
    clipRyPx: number,
  ) {
    if (!el) return
    el.style.setProperty('--tz', '200px')
    el.style.translate = `calc(-50% + ${dx.toFixed(1)}px) calc(-50% + ${dy.toFixed(1)}px)`
    const clipBottom = dy + clipBasePx
    if (clipBottom <= 0) {
      el.style.clipPath = 'none'
    } else if (clipBottom >= 300) {
      el.style.clipPath = 'inset(0px 0px 100% 0px)'
    } else {
      el.style.clipPath = `inset(0px ${sideInsetPx}px ${clipBottom.toFixed(1)}px ${sideInsetPx}px round 0px 0px 50% 50% / 0px 0px ${clipRyPx}px ${clipRyPx}px)`
    }
  }

  animations.cancelEnterMarker = cleanupEnterMarker
  animations.syncVoidGeometry = (nodeId?: string) => {
    const geom = computeVoidGeometry(nodeId)
    const jumpHeight = readCssPx('--player-marker-jump-height', 75)
    const phase = document.documentElement.dataset.markerEnterPhase
    if (phase === 'jump') {
      applyPlayerPose(player.ref, geom.dxPx, -jumpHeight, geom.clipBasePx, geom.sideInsetPx, geom.clipRyPx)
    } else if (phase === 'fall') {
      applyPlayerPose(player.ref, geom.dxPx, 120 - geom.clipBasePx, geom.clipBasePx, geom.sideInsetPx, geom.clipRyPx)
    } else if (phase === 'close') {
      applyPlayerPose(player.ref, geom.dxPx, 300 - geom.clipBasePx, geom.clipBasePx, geom.sideInsetPx, geom.clipRyPx)
    }
  }

  animations.enterMarker = async (nodeId, isDrama = false, opts) => {
    cleanupEnterMarker()
    return new Promise<void>((res) => {
      activeResolve = res
      const root = document.documentElement
      const jumpMs = readCssMs('--player-jump-start-animation-ms', PLAYER_JUMP_START_ANIMATION_MS)
      const fallMs = isDrama
        ? readCssMs('--player-marker-fall-dramatic-ms', PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS)
        : readCssMs('--player-marker-fall-ms', PLAYER_MARKER_FALL_ANIMATION_MS)
      const closeMs = readCssMs('--player-marker-void-close-ms', PLAYER_MARKER_VOID_CLOSE_MS)
      const jumpHeight = readCssPx('--player-marker-jump-height', 75)
      const geom = computeVoidGeometry(nodeId)
      const fallEndDy = 300 - geom.clipBasePx
      const totalFallDist = fallEndDy + jumpHeight

      player.setLocked(true)
      player.setAction('jump-start')
      root.classList.add('marker-enter')
      root.classList.toggle('marker-enter-dramatic', isDrama)
      root.dataset.markerEnterPhase = 'jump'
      SOUNDS.effects.teleportEnter.play()

      const startTime = performance.now()
      let enteredFall = false

      const tick = (now: number) => {
        const elapsed = now - startTime

        if (elapsed < jumpMs) {
          const p = elapsed / jumpMs
          if (p <= 0.2) {
            applyPlayerPose(player.ref, 0, 0, geom.clipBasePx, geom.sideInsetPx, geom.clipRyPx)
          } else {
            const u = (p - 0.2) / 0.8
            const easeOutQuad = 1 - (1 - u) * (1 - u)
            const dx = geom.dxPx * easeOutQuad
            const dy = -jumpHeight * easeOutQuad
            applyPlayerPose(player.ref, dx, dy, geom.clipBasePx, geom.sideInsetPx, geom.clipRyPx)
          }
          activeRafId = requestAnimationFrame(tick)
          return
        }

        if (!enteredFall) {
          enteredFall = true
          player.setAction('jump-midair')
          root.dataset.markerEnterPhase = 'fall'
          if (isDrama) {
            SOUNDS.music.dramatic.stop()
            SOUNDS.music.dramatic.play()
          }
        }

        const fallElapsed = elapsed - jumpMs
        if (fallElapsed < fallMs) {
          const t = fallElapsed / fallMs
          let dy: number
          if (isDrama) {
            const rimDy = -geom.clipBasePx
            if (t < 0.15) {
              const u = t / 0.15
              dy = -jumpHeight + (rimDy + jumpHeight) * (u * u)
            } else {
              const u = (t - 0.15) / 0.85
              dy = rimDy + 300 * u
            }
          } else {
            dy = -jumpHeight + totalFallDist * (t * t)
          }
          applyPlayerPose(player.ref, geom.dxPx, dy, geom.clipBasePx, geom.sideInsetPx, geom.clipRyPx)
          activeRafId = requestAnimationFrame(tick)
          return
        }

        activeRafId = null
        applyPlayerPose(player.ref, geom.dxPx, fallEndDy, geom.clipBasePx, geom.sideInsetPx, geom.clipRyPx)
        root.dataset.markerEnterPhase = 'close'

        activeTimers.push(
          setTimeout(() => {
            if (opts?.keepClosedOnFinish) {
              if (isDrama) SOUNDS.music.dramatic.stop()
              const resolve = activeResolve
              activeResolve = null
              resolve?.()
            } else {
              cleanupEnterMarker()
            }
          }, closeMs + 60),
        )
      }

      activeRafId = requestAnimationFrame(tick)
    })
  }

  animations.prepareExitMarker = () => {
    const root = document.documentElement
    player.setLocked(true)
    root.classList.add('marker-exit')
    root.dataset.markerExitPhase = 'hidden'
  }

  animations.exitMarker = async () => {
    return new Promise<void>((res) => {
      const root = document.documentElement

      player.setLocked(true)
      root.style.setProperty('--marker-exit-tx', `${Math.round(player.__gameloop.tx)}px`)
      root.classList.add('marker-exit')
      root.dataset.markerExitPhase = 'open'
      SOUNDS.effects.teleportExit.play()

      setTimeout(() => {
        player.setAction('jump-midair')
        root.dataset.markerExitPhase = 'rise'

        setTimeout(() => {
          player.setAction('jump-end')
          root.dataset.markerExitPhase = 'land'

          setTimeout(() => {
            root.classList.remove('marker-exit')
            delete root.dataset.markerExitPhase
            root.style.removeProperty('--marker-exit-tx')
            player.setAction('idle')
            if (!interaction.isActive()) player.setLocked(false)
            res()
          }, PLAYER_JUMP_END_ANIMATION_MS)
        }, PLAYER_MARKER_RISE_ANIMATION_MS)
      }, PLAYER_MARKER_VOID_OPEN_MS)
    })
  }
}
