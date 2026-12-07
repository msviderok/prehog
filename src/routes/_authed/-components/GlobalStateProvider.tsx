import { SOUNDS } from '@/audio'
import { DebugPanel } from '@/components/game-ui/DebugPanel'
import { api } from '@/convex/api'
import {
  PLAYER_JUMP_END_ANIMATION_MS,
  PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS,
  PLAYER_JUMP_START_ANIMATION_MS,
  PLAYER_MARKER_FALL_ANIMATION_MS,
  PLAYER_MARKER_VOID_CLOSE_MS,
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
import { batch, createEffect, createMemo, createSignal, ErrorBoundary, on, Show, type ParentProps } from 'solid-js'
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
  const player = createPlayer(props.initialState)
  const popover = createPopover()
  const dialog = createDialog()
  const scene = createScene()
  const animations: GlobalState['animations'] = { enterMarker: async () => {} }
  const interaction = createInteraction({ player, dialog, animations })
  const { data: otherPlayersIds } = useStableQuery(api.users.listOnlineUsers, {}, { initialData: [] })
  const gameState = new GameState({ globalState: { player, scene }, initialState: props.initialState })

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
      <DialogPrimitive.Root
        data-slot="dialog"
        modal="trap-focus"
        open={dialog.isOpen()}
        dismissible={false}
      >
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

function createPlayer(initialState: InitialState) {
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
  const player: GlobalState['player'] = {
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

function useKeyboardManager(): void {
  const { player } = useGlobalState()
  const updateIsWalking = useMutation(api.gameState.setIsWalking)
  const updateIsRunning = useMutation(api.gameState.setIsRunning)
  const updateDirection = useMutation(api.gameState.setDirection)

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
        if (player.isLocked() || isTypingInField) return

        const keys = new Set(held.map((k) => k.toLowerCase()))
        const left = keys.has('a') || keys.has('arrowleft')
        const right = keys.has('d') || keys.has('arrowright')
        const walking = left || right
        const running = keys.has('shift')
        const direction = left === right ? 0 : left ? -1 : 1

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
          void updateDirection.mutate({ direction: direction })
        }
      },
    ),
  )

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

function useAnimationManager() {
  const { player, interaction, animations } = useGlobalState()

  animations.enterMarker = async (_nodeId, isDrama = false) => {
    return new Promise<void>((res) => {
      const root = document.documentElement
      const fallMs = isDrama ? PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS : PLAYER_MARKER_FALL_ANIMATION_MS

      player.setLocked(true)
      player.setAction('jump-start')
      root.classList.add('marker-enter')
      root.classList.toggle('marker-enter-dramatic', isDrama)
      root.dataset.markerEnterPhase = 'jump'

      setTimeout(() => {
        player.setAction('jump-midair')
        root.dataset.markerEnterPhase = 'fall'

        if (isDrama) {
          SOUNDS.music.dramatic.stop()
          SOUNDS.music.dramatic.play()
        }

        setTimeout(() => {
          root.dataset.markerEnterPhase = 'close'

          setTimeout(() => {
            if (isDrama) SOUNDS.music.dramatic.stop()
            root.classList.remove('marker-enter', 'marker-enter-dramatic')
            delete root.dataset.markerEnterPhase
            player.setAction('idle')
            if (!interaction.isActive()) player.setLocked(false)
            res()
          }, PLAYER_MARKER_VOID_CLOSE_MS)
        }, fallMs)
      }, PLAYER_JUMP_START_ANIMATION_MS)
    })
  }
}
