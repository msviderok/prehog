import { SOUNDS } from '@/audio'
import { EngineToggle } from '@/components/game-ui/EngineToggle'
import { EngineTools } from '@/components/game-ui/EngineTools'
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
import { jumpPose, jumpTotal, resolveMovement, startHop, type HopState, type MoveInput } from '@/lib/touch-physics'
import { phone } from '@/components/game-ui/phone/phone'
import { scan } from '@/components/game-ui/phone/scan'
import { boot } from '@/lib/boot'
import { guest } from '@/lib/guest'
import { useAudioManager } from '@/audio/context'
import { footstepPanNormalized } from '@/audio/footsteps'
import { useStableQuery } from '@/lib/useStableQuery'
import { Dialog as DialogPrimitive } from '@msviderok/base-ui-solid/dialog'
import { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import { createHeldKeys, createHotkey } from '@tanstack/solid-hotkeys'
import { useBlocker, useMatches } from '@tanstack/solid-router'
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
  onMount,
  Show,
  untrack,
  type ParentProps,
} from 'solid-js'
import { createRtcState } from '../../../lib/createRtcState'
import { GameState, getCameraOffset, seenHalf } from './GameState'
import { GlobalStateContext, useGlobalState } from './GlobalStateContext'
import { Loading } from './Loading'
import { preloadPlayerSkins } from './preloadPlayerSkins'
import { TouchControls } from './TouchControls'
import { paintPlayer } from './paintPlayer'
import footprints from './scene-geometry/footprints.gen.json'
import { sceneGeometry, type Point } from './scene-geometry'
import type { SceneRevisions } from './liveScene'
import { collisionDetected, useGameLoop } from './useGameLoop'
import { createTouchPhysics } from './useTouchPhysics'
import { useWarmScenes } from './useWarmScenes'
import { useGuestUpgrade } from './useGuestUpgrade'
import { useShowPhone } from './useShowPhone'
import { useWatchPresence } from './useWatchPresence'

type InitialState = FunctionReturnType<typeof api.gameState.getMyInitialState>

function guestInitialState(scene: CurrentScene): InitialState {
  const { skin, hat } = guest.look() ?? { skin: 0, hat: 0 }
  return { x: null, y: null, isWalking: false, direction: 'right', skin, hat, phone: 0, scene }
}

export function GameEngine(props: ParentProps) {
  const touchPhysics = createTouchPhysics()
  const { data: savedInitialState } = useQuery(api.gameState.getMyInitialState, {}, () => ({
    enabled: !guest.playing(),
  }))
  const matches = useMatches()
  const guestScene = () => {
    const matched = matches()
      .map(
        (match) => (match.loaderData as { revisions?: SceneRevisions } | undefined)?.revisions?.layout.snapshot.scene,
      )
      .find((scene): scene is CurrentScene => !!scene && guest.canVisit(scene))
    return matched ?? 'main'
  }
  const myPlayerInitialState = () => (guest.playing() ? guestInitialState(guestScene()) : savedInitialState())
  const [arePlayerSkinsReady, setPlayerSkinsReady] = createSignal(false)

  onMount(() => {
    boot.filesIn()
    let mounted = true
    onCleanup(() => {
      mounted = false
    })
    void preloadPlayerSkins().then(() => {
      if (mounted) setPlayerSkinsReady(true)
    })
  })

  const [initial, setInitial] = createSignal<{ state: InitialState; revisions: SceneRevisions }>()
  createEffect(() => {
    if (initial()) return
    const state = myPlayerInitialState()
    const revisions = matches()
      .map((match) => (match.loaderData as { revisions?: SceneRevisions } | undefined)?.revisions)
      .find((revisions) => revisions?.layout.snapshot.scene === state?.scene)
    if (state && revisions && arePlayerSkinsReady()) {
      boot.step('spot', 3, 3)
      setInitial({ state, revisions })
    }
  })

  return (
    <ErrorBoundary
      fallback={(err, _reset) => {
        console.log('🔴')
        console.error(err)
        boot.fail()
      }}
    >
      <Show when={initial()} fallback={<Loading />}>
        <GlobalStateProvider
          initialState={initial()!.state}
          revisions={initial()!.revisions}
          touchPhysics={touchPhysics}
        >
          {props.children}
        </GlobalStateProvider>
      </Show>
    </ErrorBoundary>
  )
}

function GlobalStateProvider(
  props: ParentProps<{
    initialState: InitialState
    revisions: SceneRevisions
    touchPhysics: GlobalState['touchPhysics']
  }>,
) {
  const rtc = createRtcState()
  const touchPhysics = props.touchPhysics
  const { layout, perspective } = props.revisions
  const spawn = sceneGeometry(layout.snapshot, perspective.snapshot, footprints).spawn()
  const player = createPlayer(props.initialState, () => gameState, touchPhysics, spawn)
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
  const { data: otherPlayersIds } = useStableQuery(
    api.users.listOnlineUsers,
    {},
    {
      initialData: [],
      get enabled() {
        return !guest.playing()
      },
    },
  )
  const gameState = new GameState({
    globalState: { player, scene },
    initialState: props.initialState,
    revisions: props.revisions,
  })

  if (import.meta.hot) {
    import.meta.hot.on('vite:afterUpdate', () => {
      gameState.updateSceneCssVariables()
      // player.setLocked(false)
    })
  }

  if (import.meta.env.DEV) {
    // Walking somewhere takes seconds, so `scripts/game.mjs` and other tools put the player there with this.
    const teleport = (event: Event) => {
      if (player.isLocked()) return
      const place = (event as CustomEvent<string | Point>).detail
      const trigger = gameState.encounters().find((encounter) => encounter.id === place)?.trigger
      const target = trigger ? { x: (trigger.x1 + trigger.x2) / 2, y: (trigger.y1 + trigger.y2) / 2 } : place
      if (!target || typeof target === 'string' || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return
      const cache = gameState.scene()
      const { geometry } = cache.static
      // From the walkway towards the target, so the player ends up where they could have walked to.
      const from = { x: target.x, y: geometry.spawn().y }
      const point = geometry.move(from, { x: 0, y: target.y - from.y })
      if (trigger && !collisionDetected(geometry.footBox(point), trigger)) return
      player.updatePosition(point.x, cache, point.y)
      scene.centerCameraAtPlayer(player, cache)
      event.preventDefault()
    }
    window.addEventListener('prehog:teleport', teleport)
    onCleanup(() => window.removeEventListener('prehog:teleport', teleport))
  }

  return (
    <GlobalStateContext.Provider
      value={{
        gameState,
        scene,
        rtc,
        touchPhysics,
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
            <TouchControls />
            <Show when={!guest.playing() && (import.meta.env.DEV || touchPhysics.canEdit())}>
              <EngineTools />
            </Show>
            <Show when={!guest.playing() && (import.meta.env.DEV || player.isAdmin())}>
              <EngineToggle />
            </Show>
          </GameInnerImplementaion>
        </PopoverPrimitive.Root>
      </DialogPrimitive.Root>
    </GlobalStateContext.Provider>
  )
}

function GameInnerImplementaion(props: ParentProps) {
  useGameLoop()
  useGuestUpgrade()
  useWatchPresence()
  useShowPhone()
  useWarmScenes()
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

function createPlayer(
  initialState: InitialState,
  getGameState: () => GameState,
  touchPhysics: GlobalState['touchPhysics'],
  spawn: Point,
) {
  const clerk = useClerk()
  const isAdmin = createMemo(() => !!clerk()?.user?.publicMetadata?.isAdmin)
  const [hat, setHat] = createSignal<number>(initialState.hat)
  const [skin, setSkin] = createSignal(initialState.skin)
  const [phoneLook, setPhoneLook] = createSignal(initialState.phone)
  const [isWalking, setIsWalking] = createSignal(false)
  const [isRunning, setIsRunning] = createSignal(false)
  const [direction, setDirection] = createSignal<MovementDirection>(0)
  const [facingDirection, setFacingDirection] = createSignal<FacingDirection>(initialState.direction)
  const [renderedSlotRef, setRenderedSlotRef] = createSignal<HTMLElement>()
  const [action, setAction] = createSignal<MyPlayerAction>('idle')
  const { setFootstepSpatial } = useAudioManager()
  const [locked, setLocked] = createSignal(false)
  const isJumping = createMemo(() => action().startsWith('jump-'))
  const { cancelHop, ...movement } = createMovement(() => player, getGameState, touchPhysics.settings)
  const [floorPosition, setFloorPosition] = createSignal(spawn)
  const player: GlobalState['player'] = {
    ...movement,
    floorPosition,
    ...spawn,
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
    phone: phoneLook,
    setPhone: setPhoneLook,
    phoneOut: () => (scan.code() ? 'up' : phone.isOpen() ? 'down' : undefined),
    direction,
    setDirection,
    facingDirection,
    isLocked: locked,
    setLocked(value) {
      if (value)
        batch(() => {
          setLocked(true)
          cancelHop()
        })
      else setLocked(false)
      return value
    },
    __gameloop: {
      tx: 0,
      direction: 0,
      speed: 0,
      hitbox: { x1: 0, x2: 0, y1: 0, y2: 0 },
      shouldSendBatches: false,
      isHijacked: false,
      lastPosition: null,
      paused: false,
    },
    setInitialData(data) {
      batch(() => {
        player.x = data.x ?? spawn.x
        setHat(data.hat)
        setSkin(data.skin)
        setDirection(0)
        setFacingDirection(data.direction)
      })
    },
    updatePosition(newPlayerX, sceneCache, y = player.y) {
      player.x = newPlayerX
      player.y = y
      const { geometry, worldUnitX } = sceneCache.static
      const point = { x: player.x, y }
      Object.assign(player.__gameloop.hitbox, geometry.footBox(point))
      const cameraOffset = getCameraOffset(player, sceneCache)
      const cameraX = cameraOffset * worldUnitX
      player.__gameloop.tx = player.x * worldUnitX - cameraX
      setFootstepSpatial({
        panNormalized: footstepPanNormalized(player.x, cameraOffset, seenHalf(sceneCache)),
        depthT: geometry.depth(point.y).t,
      })
      paintPlayer(
        player.ref,
        renderedSlotRef(),
        point,
        // Rounded in two steps, like the camera. Otherwise the player shakes by 1px while the camera follows.
        `${Math.round(player.__gameloop.tx) + Math.round(cameraX)}px`,
        sceneCache.static,
      )
      if (floorPosition().x !== point.x || floorPosition().y !== point.y) setFloorPosition(point)
    },
    updateForNewScene(sceneCache, lastKnownX, savedY) {
      const { geometry } = sceneCache.static
      const spawn = geometry.spawn()
      const point = geometry.move({ x: lastKnownX ?? spawn.x, y: savedY ?? spawn.y }, { x: 0, y: 0 })
      this.updatePosition(point.x, sceneCache, point.y)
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

  const { data: currentHat } = useQuery(api.gameState.getMyHat, {}, () => ({
    initialData: initialState.hat,
    enabled: !guest.playing(),
  }))
  createEffect(
    on(currentHat, (h) => {
      if (h != null && h !== player.hat()) setHat(h)
    }),
  )

  const { data: currentSkin } = useQuery(api.gameState.getMySkin, {}, () => ({
    initialData: initialState.skin,
    enabled: !guest.playing(),
  }))
  createEffect(
    on(currentSkin, (s) => {
      if (s != null && s !== player.skin()) setSkin(s)
    }),
  )

  const { data: shouldSendBatches } = useQuery(api.gameState.shouldSendRealTimeMovement, {}, () => ({
    initialData: false,
    enabled: !guest.playing(),
  }))
  createEffect(
    on(shouldSendBatches, (shouldSend) => {
      player.__gameloop.shouldSendBatches = shouldSend ?? false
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

declare global {
  interface Scene {
    backgroundRef: HTMLElement | undefined
  }
}

function createScene(): GlobalState['scene'] {
  const [viewportRef, setViewportRef] = createSignal<HTMLDivElement>()
  let paintedRef: HTMLElement | undefined
  let paintedTransform: string | undefined
  const scene: GlobalState['scene'] = {
    ref: null as unknown as HTMLElement,
    popupContainerRef: null as unknown as HTMLElement,
    backgroundRef: undefined,
    elementsContainerRef: null as unknown as HTMLElement,
    viewportRef,
    setViewportRef,
    tx: 0,
    centerCameraAtPlayer(player: MyPlayer, sceneCache: SceneCache) {
      const cameraLeftX = getCameraOffset(player, sceneCache)
      scene.tx = cameraLeftX * sceneCache.static.worldUnitX
      // One transform moves the whole scene. Never pass this down as a CSS variable: every asset, marker and sign
      // would restyle on every frame.
      const transform = `translate3d(${-Math.round(scene.tx)}px, 0px, 0px)`
      if (transform === paintedTransform && scene.ref === paintedRef) return
      scene.ref.style.transform = paintedTransform = transform
      paintedRef = scene.ref
    },
  }
  return scene
}

function isTypingInField() {
  const active = document.activeElement
  return (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    (active instanceof HTMLElement && active.isContentEditable)
  )
}

/** The floor is seen at an angle, so a step up or down covers fewer pixels than a step to the side. */
const VERTICAL_SPEED = 0.75

function createMovement(
  getPlayer: () => MyPlayer,
  getGameState: () => GameState,
  settings: GlobalState['touchPhysics']['settings'],
) {
  const updateIsWalking = useMutation(api.gameState.setIsWalking)
  const updateIsRunning = useMutation(api.gameState.setIsRunning)
  const updateDirection = useMutation(api.gameState.setDirection)
  const { setGuestSteps } = useAudioManager()
  createEffect(() => {
    if (!guest.playing()) return
    const player = getPlayer()
    setGuestSteps({ walking: player.isWalking(), running: player.isRunning(), scene: getGameState().currentScene() })
  })
  const heldKeys = createHeldKeys()
  const [hasMoved, setHasMoved] = createSignal(false)
  const stopped: MoveInput = { direction: 0, speed: 0 }
  const grounded: HopState = { active: false, airDirection: 0, airSpeed: 0, airRunning: false }

  type Input = MoveInput & { dx?: number; dy?: number }
  let touchInput: Input | null = null
  let vector = { x: 0, y: 0 }
  let goal: { x: number; y: number } | undefined
  let autoInput: { direction: -1 | 1; run: boolean } | undefined
  let stopAutoWalk: (() => void) | undefined
  let hop = grounded
  let hopFrame: number | undefined
  let hopElement: HTMLDivElement | undefined
  const readout: ReturnType<MyPlayer['touchReadout']> = { source: '—', hop: null }

  function keyboardInput(): Input {
    if (isTypingInField()) return stopped
    const keys = new Set(heldKeys().map((key) => key.toLowerCase()))
    const left = keys.has('a') || keys.has('arrowleft')
    const right = keys.has('d') || keys.has('arrowright')
    const shiftHeld = keys.has('shift')
    const up = keys.has('w') || keys.has('arrowup')
    const down = keys.has('s') || keys.has('arrowdown')
    return {
      dy: Number(down) - Number(up),
      direction: left === right ? 0 : left ? -1 : 1,
      speed: shiftHeld ? settings().shiftRunMod : 1,
      forceRunning: shiftHeld,
    }
  }

  function currentInput(): Input {
    if (getPlayer().isLocked() || phone.hasKeys()) {
      readout.source = '—'
      return stopped
    }
    if (touchInput) {
      readout.source = 'stick'
      return touchInput
    }
    if (autoInput) {
      readout.source = '—'
      return { direction: autoInput.direction, speed: autoInput.run ? settings().shiftRunMod : 1 }
    }
    const keys = keyboardInput()
    readout.source = keys.direction || keys.dy || keys.forceRunning ? 'keys' : '—'
    return keys
  }

  function applyMovement({ walking, running, direction, speed }: ReturnType<typeof resolveMovement>) {
    const player = getPlayer()
    const prevWalking = player.isWalking()
    const prevRunning = player.isRunning()
    const prevDirection = player.direction()

    batch(() => {
      player.setIsWalking(walking)
      player.setIsRunning(running)
      player.setDirection(direction)
      if (!hop.active && !player.isLocked()) player.setAction(walking ? 'walk' : 'idle')
      player.__gameloop.speed = speed
    })

    if (guest.playing()) return
    if (prevWalking !== walking) void updateIsWalking.mutate({ isWalking: walking })
    if (prevRunning !== running) void updateIsRunning.mutate({ isRunning: running })
    if (direction !== 0 && prevDirection !== direction) void updateDirection.mutate({ direction })
  }

  function syncMovement() {
    const input = currentInput()
    if ((input.direction || input.dy) && readout.source !== '—') setHasMoved(true)
    const vertical = input.dy && !input.direction
    const result = resolveMovement(vertical ? { ...input, direction: 1 } : input, hop, settings())
    if (vertical) result.direction = 0
    vector = { x: input.dx ?? result.direction, y: input.dy ?? 0 }
    hop = result.hop
    applyMovement(result)
  }

  function setTouchInput(input: Input | null) {
    touchInput = input
    if (input?.direction || input?.dy) stopAutoWalk?.()
    syncMovement()
  }

  function clearHop() {
    if (hopFrame !== undefined) cancelAnimationFrame(hopFrame)
    hopFrame = undefined
    if (hopElement) {
      delete hopElement.dataset.hop
      delete hopElement.dataset.hopAir
      for (const property of ['--hop-start-ms', '--hop-end-ms', '--hop-lift', '--hop-shadow']) {
        hopElement.style.removeProperty(property)
      }
      hopElement = undefined
    }
    readout.hop = null
    hop = grounded
  }

  function cancelHop() {
    if (!hop.active) return
    clearHop()
    if (getPlayer().isLocked()) getPlayer().setAction('idle')
    syncMovement()
  }

  function jump() {
    const player = getPlayer()
    if (hop.active || player.isJumping() || player.isLocked() || phone.hasKeys() || !player.ref) return false
    if (isTypingInField()) return false
    const takeoffSettings = settings()
    hop = startHop(currentInput(), takeoffSettings)
    hopElement = player.ref
    hopElement.dataset.hop = 'true'
    player.setAction('jump-start')
    setHasMoved(true)
    const started = performance.now()
    let appliedSettings: typeof takeoffSettings | undefined

    function frame(now: number) {
      const elapsed = now - started
      const config = settings()
      if (elapsed >= jumpTotal(config) || !hopElement) {
        cancelHop()
        return
      }
      if (appliedSettings !== config) {
        hopElement.style.setProperty('--hop-start-ms', `${config.jumpCrouchMs + config.jumpAirMs / 2}ms`)
        hopElement.style.setProperty('--hop-end-ms', `${config.jumpAirMs / 2 + config.jumpLandMs}ms`)
        appliedSettings = config
      }
      const pose = jumpPose(elapsed, config)
      if (player.action() !== pose.sprite) player.setAction(pose.sprite)
      hopElement.dataset.hopAir = String(pose.phase === 'air')
      hopElement.style.setProperty('--hop-lift', `${pose.lift}px`)
      hopElement.style.setProperty('--hop-shadow', `${1 - (0.45 * pose.lift) / Math.max(1, config.jumpHeightPx)}`)
      readout.hop = { phase: pose.phase, elapsed, lift: pose.lift, speed: hop.airSpeed }
      syncMovement()
      hopFrame = requestAnimationFrame(frame)
    }

    frame(started)
    return true
  }

  createEffect(
    on(heldKeys, () => {
      const input = keyboardInput()
      if (input.direction || input.dy) stopAutoWalk?.()
      syncMovement()
    }),
  )
  createEffect(on(settings, syncMovement))
  // The keys move around on the phone now, so the hedgehog stops to look at it.
  createEffect(
    on(
      phone.hasKeys,
      (taken) => {
        if (taken) {
          touchInput = null
          stopAutoWalk?.()
        }
        syncMovement()
      },
      { defer: true },
    ),
  )
  createEffect(() => {
    if (getPlayer().isLocked())
      untrack(() => {
        touchInput = null
        stopAutoWalk?.()
        cancelHop()
        syncMovement()
      })
    else untrack(syncMovement)
  })
  createEffect(
    on(
      () => getGameState().currentScene(),
      () => {
        touchInput = null
        stopAutoWalk?.()
        cancelHop()
        syncMovement()
      },
      { defer: true },
    ),
  )

  function floorStep(pixels: number, cache: SceneCache) {
    const player = getPlayer()
    const { geometry, worldUnitX, worldUnitY } = cache.static
    const dx = goal ? (goal.x - player.x) * worldUnitX : vector.x
    const dy = goal ? (goal.y - player.y) * worldUnitY : vector.y * VERTICAL_SPEED
    const length = Math.hypot(dx, dy / VERTICAL_SPEED)
    const speed = pixels * player.__gameloop.speed
    const ratio = length ? (goal ? Math.min(length, speed) : speed) / length : 0
    const point = geometry.move(player, { x: (dx * ratio) / worldUnitX, y: (dy * ratio) / worldUnitY })
    player.updatePosition(point.x, cache, point.y)
  }

  async function autoWalkTo2D(target: { x: number; y: number }): Promise<boolean> {
    stopAutoWalk?.()
    const player = getPlayer()
    if (player.isLocked()) return false
    const distance = () => Math.hypot(target.x - player.x, target.y - player.y)
    let remaining = distance()
    if (remaining <= 0.5) return true
    let since = performance.now()
    return new Promise((resolve) => {
      let frame: number
      const finish = (arrived: boolean) => {
        cancelAnimationFrame(frame)
        goal = undefined
        stopAutoWalk = undefined
        autoInput = undefined
        syncMovement()
        resolve(arrived)
      }
      const poll = (now: number) => {
        const next = distance()
        if (next <= 0.5) return finish(true)
        if (now - since >= 250) {
          if (remaining - next < 0.05) return finish(false)
          since = now
          remaining = next
        }
        frame = requestAnimationFrame(poll)
      }
      stopAutoWalk = () => finish(false)
      goal = target
      touchInput = null
      autoInput = { direction: target.x < player.x ? -1 : 1, run: remaining > 20 }
      syncMovement()
      frame = requestAnimationFrame(poll)
    })
  }

  async function autoWalkTo(x: number): Promise<void> {
    stopAutoWalk?.()
    const player = getPlayer()
    const gameState = getGameState()
    const scene = gameState.currentScene()
    const { geometry } = gameState.scene(scene).static
    const target = geometry.move({ x, y: player.y }, { x: 0, y: 0 }).x
    const distance = target - player.x
    if (Math.abs(distance) < 0.5 || player.isLocked()) return
    const direction = distance < 0 ? -1 : 1

    await new Promise<void>((resolve) => {
      let frame: number
      stopAutoWalk = () => {
        cancelAnimationFrame(frame)
        stopAutoWalk = undefined
        autoInput = undefined
        syncMovement()
        resolve()
      }

      const poll = () => {
        if (gameState.currentScene() !== scene || player.isLocked() || (target - player.x) * direction <= 0) {
          stopAutoWalk?.()
          return
        }
        frame = requestAnimationFrame(poll)
      }

      autoInput = { direction, run: Math.abs(distance) > 20 }
      syncMovement()
      frame = requestAnimationFrame(poll)
    })
  }

  function face(direction: -1 | 1) {
    const player = getPlayer()
    player.setDirection(direction)
    player.setDirection(0)
    if (!guest.playing()) void updateDirection.mutate({ direction })
  }

  onCleanup(() => {
    clearHop()
    stopAutoWalk?.()
  })

  return {
    autoWalkTo,
    autoWalkTo2D,
    face,
    floorStep,
    jump,
    cancelHop,
    setTouchInput,
    hasMoved,
    touchReadout: () => readout,
  }
}

function useKeyboardManager(): void {
  const { player } = useGlobalState()
  createHotkey(
    'Space',
    () => {
      player.jump()
    },
    {
      requireReset: true,
      conflictBehavior: 'allow',
      get enabled() {
        return !player.isLocked() && !isTypingInField()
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

    const playerStandingBottomY = player.y * sceneCache.static.worldUnitY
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
      root.style.setProperty(
        '--marker-exit-tx',
        `${Math.round(player.x * gameState.sceneCacheForGameLoop().static.worldUnitX)}px`,
      )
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
