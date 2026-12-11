import { SOUNDS } from '@/audio'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { createPolygonClipPath, isMarkerAction, random } from '@/lib/utils'
import type { Hotkey } from '@tanstack/solid-hotkeys'
import { cn } from 'cn'
import { batch, createEffect, createMemo, createSignal, Index, on, type JSX, type ParentProps } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'
import { useInteractiveNode } from './context'
import { useSceneChange } from './useSceneChange'

const POLYGON_SIDES = 14
const POLYGON_ARR = Array.from({ length: POLYGON_SIDES }, (_, i) => i)
const POLYGON_BOTTOM_PLANE_CLIP_PATH = createPolygonClipPath(POLYGON_SIDES)

export function Root(props: ParentProps<{ x: number; y: number }>) {
  const { id, node } = useInteractiveNode<'popover'>()
  const { gameState } = useGlobalState()
  const sceneName = useSceneContext()
  const [size, setSize] = createSignal<Size>({ width: 0, height: 0 })
  const [hitbox, setHitbox] = createSignal<Hitbox>({ x1: 0, x2: 0, y1: 0, y2: 0 })

  node.data.marker = { x: props.x, y: props.y, reactive: { size, setSize, hitbox, setHitbox } }
  node.hitbox.x1 = node.data.marker.x - gameState.scene(sceneName).static.eventMarkerRadius
  node.hitbox.x2 = node.data.marker.x + gameState.scene(sceneName).static.eventMarkerRadius
  node.hitbox.y1 = node.data.marker.y - gameState.scene(sceneName).static.eventMarkerHeight
  node.hitbox.y2 = node.data.marker.y + gameState.scene(sceneName).static.eventMarkerHeight
  node.size.width = node.hitbox.x2 - node.hitbox.x1
  node.size.height = node.hitbox.y2 - node.hitbox.y1
  node.data.marker.reactive.setSize(node.size)
  node.data.marker.reactive.setHitbox(node.hitbox)

  gameState.scene(sceneName).nodes.registerSlot(id, 'marker', () => <EventMarker {...props} />)
  return null
}

function EventMarker(props: ParentProps<{ x: number; y: number }>) {
  const { interaction, player } = useGlobalState()
  const { id, node } = useInteractiveNode<'popover'>()
  const delay = random(1, 10)

  createEffect(
    on(
      () => node.collided(),
      (isOpen, prevIsOpen) => {
        if (prevIsOpen == null) return
        SOUNDS.effects[isOpen ? 'markerEnter' : 'markerLeave'].play()
      },
    ),
  )

  const action = createMemo(() => {
    const data = interaction.data()
    if (isMarkerAction(data) === false) return
    return node.collided() && data.nodeId === id ? data : undefined
  })

  return (
    <div
      class="marker"
      data-delay={delay}
      data-collided={+node.collided()}
      data-locked={+player.isLocked()}
      data-node-tx={node.data.marker.reactive.hitbox().x1}
      data-node-ty={node.data.marker.reactive.hitbox().y1}
      data-node-width={node.data.marker.reactive.size().width}
      data-node-height={node.data.marker.reactive.size().height}
    >
      <div
        class={cn('marker-polygons', action()?.type === 'marker-enter' && 'marker-enter-anchor')}
        data-anchor-node-id={id}
        data-len={POLYGON_SIDES}
        data-bottom-clip-path={POLYGON_BOTTOM_PLANE_CLIP_PATH}
      >
        <Index each={POLYGON_ARR}>{(_, idx) => <span style={{ '--i': `${idx}` }} />}</Index>
      </div>
      {props.children}
    </div>
  )
}

export function Pill(
  props: {
    /** @default "Interact" */
    label?: JSX.Element
    /** @default "x" of the marker */
    offsetX?: number
    /** @default "y" of the marker - (player height * 1.3 WUy) */
    offsetY?: number
    /** @default "E" */
    hotkey?: Hotkey
    preferNearest?: boolean
    static?: boolean
  } & (
    | {
        onInteract: (node: InteractiveNode) => void
        goTo?: never
      }
    | {
        onInteract?: never
        goTo?: CurrentScene
        dramatic?: boolean
      }
  ),
) {
  const sceneChange = useSceneChange()
  const { node, id } = useInteractiveNode()
  const { player, interaction, gameState } = useGlobalState()
  const sceneName = useSceneContext()
  const y = createMemo(
    () =>
      (props.offsetY ?? gameState.scene(sceneName).static.playerHeight * 1.3 * -1) *
      gameState.scene(sceneName).static.worldUnitY,
  )
  const x = createMemo(() => (props.offsetX ?? 0) * gameState.scene(sceneName).static.worldUnitX)

  const disabled = createMemo(() => interaction.isActive() || player.isLocked() || node.collided() !== true)

  return (
    <div
      class={cn('marker-floating-action', disabled() && 'quick-hide')}
      style={{ '--ty': `${y()}px`, '--tx': `${x()}px` }}
    >
      <div class={cn((props.static === false || props.static === undefined) && 'animate-pulseY')}>
        <div class="border-glow-ph-light-cornflower-blue flex h-18 w-max items-center justify-center gap-3 rounded-full border-6 bg-shade-ph-dark-cornflower-blue/60 px-5">
          <KeycapButton.Keycap
            disabled={disabled()}
            hotkey={props.hotkey ?? 'E'}
            class="w-auto"
            onPress={async (event) => {
              if (props.preferNearest && event instanceof KeyboardEvent && node.type === 'popover') {
                const x = node.data.marker.x
                const distance = Math.abs(x - player.x)
                const candidates = gameState.scene(sceneName).nodes.byType('popover')
                for (const candidate of candidates.values()) {
                  if (!candidate.collided()) continue
                  const otherX = candidate.data.marker.x
                  const otherDistance = Math.abs(otherX - player.x)
                  if (otherDistance < distance || (otherDistance === distance && otherX < x)) return
                }
              }
              if (props.onInteract) {
                return props.onInteract(node)
              }

              if (props.goTo) {
                await sceneChange({
                  nodeId: id,
                  goTo: props.goTo,
                  dramatic: props.dramatic,
                  fromScene: sceneName,
                })
                return
              }

              throw new Error('Unhandled event interaction')
            }}
          />
          <span class="text-xl comic">{props.label ?? 'Interact'}</span>
        </div>
      </div>
    </div>
  )
}
