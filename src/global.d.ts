import type { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import type { FunctionReturnType } from 'convex/server'
import type { Accessor, JSX, Setter } from 'solid-js'
import type { api } from '../convex/_generated/api'
import type { Doc, Id } from '../convex/_generated/dataModel'
import type { RtcState } from './lib/createRtcState'
import type { MoveInput, jumpPose } from './lib/touch-physics'
import type { createTouchPhysics } from './routes/_authed/-components/useTouchPhysics'
import type { NodeRegistry } from './routes/_authed/-components/NodeRegistry'
import type { SoundsUI } from './audio/index'
import type { GameState } from './routes/_authed/-components/GameState'

declare global {
  type PanelTypeChat = Extract<Doc<'floating_panels'>, { type: 'chat' }>
  type PanelTypeRTC = Extract<Doc<'floating_panels'>, { type: 'rtc' }>

  type MessageDM = Extract<Doc<'chat_messages'>, { type: 'dm' }>
  type MessageSystem = Extract<Doc<'chat_messages'>, { type: 'system' }>
  type MessageSystemCall = Extract<Doc<'chat_messages'>['body'], { type: 'call' }>
  type MessageBodySystemCallEnded = Extract<Doc<'chat_messages'>['body'], { type: 'call'; status: 'ended' }>
  type MessageBodySystemCallDeclined = Extract<Doc<'chat_messages'>['body'], { type: 'call'; status: 'declined' }>

  type CallRtcMessageOffer = Extract<Doc<'call_rtc_messages'>, { type: 'offer' | 'answer' }>
  type CallRtcMessageAnswer = Extract<Doc<'call_rtc_messages'>, { type: 'offer' | 'answer' }>
  type CallRtcMessageIceCandidate = Extract<Doc<'call_rtc_messages'>, { type: 'ice-candidate' }>

  type UserData = FunctionReturnType<typeof api.users.current>

  type GameEventBatch = Doc<'game_event_batches'>['batch']
  type GameEvent = GameEventBatch[0]

  type KebabToPascal<S extends string> = S extends `${infer Head}-${infer Tail}`
    ? `${Capitalize<Head>}${KebabToPascal<Tail>}`
    : Capitalize<S>

  type Kind = 'audio' | 'video'

  type MaybeAccessor<T> = T | Accessor<T>

  interface Size {
    width: number
    height: number
  }

  interface Hitbox {
    x1: number
    y1: number
    x2: number
    y2: number
  }

  interface Coords {
    x: number
    y: number
  }

  type InteractiveNodeStatus = 'idle' | 'interacting'

  interface CollisionNode {
    size: { width: number; height: number }
    hitbox: { x1: number; y1: number; x2: number; y2: number }
  }

  type OtherPlayerAction = CommonPlayerAction | 'jump'
  type InteractiveNode = CollisionNode & {
    collided: Accessor<boolean>
    setCollided: Setter<boolean>
    status: Accessor<InteractiveNodeStatus>
    setStatus: Setter<InteractiveNodeStatus>
  } & (
      | {
          type: 'player'
          data: CommonPlayerProps<OtherPlayerAction> & {
            batchQueue: GameEventBatch
            y: number
            slot: HTMLElement | undefined
          }
        }
      | {
          type: 'popover'
          data: {
            popover: {
              anchorX?: number
              anchorY?: number
              anchorRef: Accessor<HTMLButtonElement | undefined>
              setAnchorRef: Setter<HTMLButtonElement | undefined>
              positioner: PopoverPrimitive.Positioner.Props
            }
            dialog: {}
            marker: {
              x: number
              y: number
              reactive: {
                hitbox: Accessor<Hitbox>
                setHitbox: Setter<Hitbox>
                size: Accessor<Size>
                setSize: Setter<Size>
              }
            }
          }
        }
    )

  type InteractiveNodeOf<K extends InteractiveNode['type']> = Extract<InteractiveNode, { type: K }>

  type SceneryDialogSlotVariant = 'scenery' | 'scenery-fullscreen'

  interface Slot {
    dialogVariant?: SceneryDialogSlotVariant
    ref: HTMLElement | undefined
    setRef: <T extends HTMLElement>(el: T) => void
    component: () => JSX.Element
    containerRef: Accessor<HTMLElement | undefined>
    setContainerRef: Setter<HTMLElement | undefined>
  }
  type NodeSlots = Record<
    'marker' | 'popoverAnchor' | 'popoverContent' | 'dialogContent' | 'talk' | 'helper' | 'hint',
    Slot | undefined
  >

  type CurrentScene = Doc<'game_user_state'>['scene']
  type LoadingStatus = 'not-initiated' | 'signed-out' | 'loading-clerk' | 'loading-game-state' | UserData

  type Left = -1
  type Right = 1
  type Standing = 0
  type MovementDirection = Left | Standing | Right
  type FacingDirection = 'left' | 'right'
  type JumpStage = false | 'jump-start' | 'jump-midair' | 'jump-end'
  type CommonPlayerAction = 'idle' | 'walk'

  type PhoneOut = 'down' | 'up'

  interface CommonPlayerProps<Actions extends string> {
    ref: HTMLDivElement
    x: number
    facingDirection: Accessor<FacingDirection>
    isWalking: Accessor<boolean>
    isRunning: Accessor<boolean>
    isJumping: Accessor<boolean>
    hat: Accessor<number | undefined>
    skin: Accessor<number>
    /** Which phone they have, see `LOOKS`. */
    phone: Accessor<number>
    /** In the paw: `down` to look at it, `up` to scan something, or not at all. */
    phoneOut: Accessor<PhoneOut | undefined>
    isAdmin: Accessor<boolean>
    action: Accessor<Actions>
  }

  type MyPlayerAction = CommonPlayerAction | 'jump-start' | 'jump-midair' | 'jump-end'
  type MyPlayerJumpAction = Extract<MyPlayerAction, `jump-${string}`>
  type MyPlayerTeleportAction = Extract<MyPlayerAction, `teleport-${string}`>
  interface MyPlayer extends CommonPlayerProps<MyPlayerAction> {
    __gameloop: {
      direction: 1 | 0 | -1 // 1 – right, 0 – stopped, -1 – left
      hitbox: { x1: number; y1: number; x2: number; y2: number }
      tx: number
      speed: number
      shouldSendBatches: boolean
      isHijacked: boolean
      lastPosition: Record<string, any> | null
      paused: boolean
    }
    direction: Accessor<MovementDirection>
    y: number
    floorPosition: Accessor<{ x: number; y: number }>
    floorStep: (step: number, scene: SceneCache) => void
    autoWalkTo2D: (target: { x: number; y: number }) => Promise<boolean>
    autoWalkTo: (x: number) => Promise<void>
    /** Turns around without a step. */
    face: (direction: Left | Right) => void
    isLocked: Accessor<boolean>
    setLocked: (locked: boolean) => boolean
    setIsWalking: Setter<boolean>
    setIsRunning: Setter<boolean>
    setHat: Setter<number>
    setSkin: Setter<number>
    setPhone: Setter<number>
    setDirection: Setter<MovementDirection>
    setAction: Setter<MyPlayerAction>
    setInitialData: (data: FunctionReturnType<typeof api.gameState.getMyInitialState>) => void
    renderedSlotRef: Accessor<HTMLElement | undefined>
    setRenderedSlotRef: Setter<HTMLElement | undefined>
    jump: () => boolean
    setTouchInput: (input: (MoveInput & { dx?: number; dy?: number }) | null) => void
    hasMoved: Accessor<boolean>
    touchReadout: () => {
      source: 'stick' | 'keys' | '—'
      hop: {
        phase: ReturnType<typeof jumpPose>['phase']
        elapsed: number
        lift: number
        speed: number
      } | null
    }
    updatePosition: (newPlayerX: number, sceneCache: SceneCache, y?: number) => void
    updateForNewScene: (sceneCache: SceneCache, lastKnownX: number | undefined, savedY?: number) => void
  }

  interface Scene {
    /** Ref to the scene container element */
    ref: HTMLElement
    /** Ref to the scene background element */
    /** Ref to the scene popup container element */
    popupContainerRef: HTMLElement | undefined
    /** Ref to the scene elements container element */
    elementsContainerRef: HTMLElement | undefined
    /** Ref of the viewport which is equal to the size of the screen */
    viewportRef: Accessor<HTMLDivElement | undefined>
    setViewportRef: Setter<HTMLDivElement | undefined>
    /** The current position of the viewport a.k.a. "camera" showing the portion of the scene in world units */
    tx: number
    centerCameraAtPlayer: (player: MyPlayer, sceneCache: SceneCache) => void
  }

  interface SceneryPopover {
    isOpen: Accessor<boolean>
    activeNodeId: Accessor<string | undefined>
    prevActiveNodeId: Accessor<string | undefined>
    setActiveNode: (id: string | undefined) => void
    updatePosition?: (now?: number) => void
  }

  type SceneryDialogVariant = 'blue' | 'black'
  interface SceneryDialog {
    ref: HTMLElement
    isOpen: Accessor<boolean>
    activeNodeId: Accessor<string | undefined>
    open: (id: string, variant?: SceneryDialogVariant) => void
    close: () => void
    variant: Accessor<SceneryDialogVariant>
  }

  type InteractionData =
    | {
        type: 'idle'
      }
    | {
        type: 'marker-enter'
        nodeId: string
        isDrama: boolean
      }
    | {
        type: 'marker-teleport'
        nodeId: string
      }
    | {
        type: 'scene-change'
      }
    | { type: 'narration'; nodeId: string }
    | {
        type: 'dialog'
        nodeId: string
        onStart: () => void
        onFinish: () => void
      }
  interface Interaction {
    hostRef: Accessor<HTMLElement | undefined>
    setHostRef: Setter<HTMLElement | undefined>
    isActive: Accessor<boolean>
    data: Accessor<InteractionData>
    setData: Setter<InteractionData>
    start: (initialData: Exclude<InteractionData, { type: 'idle' }>) => void
    finish: (type?: 'confirm' | 'cancel') => void
  }

  interface GlobalState {
    gameState: GameState
    scene: Scene
    popover: SceneryPopover
    dialog: SceneryDialog
    interaction: Interaction
    player: MyPlayer
    rtc: RtcState
    touchPhysics: ReturnType<typeof createTouchPhysics>
    otherPlayersIds: Accessor<Id<'users'>[]>
    animations: {
      enterMarker: (nodeId: string, isDrama?: boolean, opts?: { keepClosedOnFinish?: boolean }) => Promise<void>
      cancelEnterMarker: () => void
      syncVoidGeometry: (nodeId?: string) => void
      prepareExitMarker: () => void
      exitMarker: () => Promise<void>
    }
  }

  interface Sound {
    ui: SoundsUI
  }
}

export {}
