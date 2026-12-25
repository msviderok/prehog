import { SOUNDS } from '@/audio'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { isMarkerAction, random } from '@/lib/utils'
import type { Hotkey } from '@tanstack/solid-hotkeys'
import { cn } from 'cn'
import {
  createEffect,
  createMemo,
  createSignal,
  on,
  onCleanup,
  onMount,
  Show,
  type JSX,
  type ParentProps,
} from 'solid-js'
import { LockedMotes, LockTag } from '../encounter-ui/LockTag'
import { framing } from '../framing/framing'
import { getCameraOffset } from '../GameState'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'
import { useInteractiveNode } from './context'
import { zFor, type Rect } from '../scene-geometry'
import { useSceneChange } from './useSceneChange'

const NEAR_DISTANCE_PX = 230

function star4Path(cx: number, cy: number, r: number) {
  const k = r * 0.19
  return `M${cx} ${cy - r}Q${cx + k} ${cy - k} ${cx + r} ${cy}Q${cx + k} ${cy + k} ${cx} ${cy + r}Q${cx - k} ${cy + k} ${cx - r} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - r}Z`
}

export function Root(
  props: ParentProps<{
    x: number
    y: number
    trigger: Rect
    id: string
    pip?: boolean
    /** This visitor can't go in yet: blue light instead of gold, and a brass padlock lying in it. */
    locked?: boolean
  }>,
) {
  const { id, node } = useInteractiveNode<'popover'>()
  const { gameState } = useGlobalState()
  const sceneName = useSceneContext()
  const [size, setSize] = createSignal<Size>({ width: 0, height: 0 })
  const [hitbox, setHitbox] = createSignal<Hitbox>({ x1: 0, x2: 0, y1: 0, y2: 0 })

  const { eventMarkerRadius: radius, eventMarkerHeight: height } = gameState.scene(sceneName).static
  node.data.marker = {
    get x() {
      return props.x
    },
    get y() {
      return props.y
    },
    reactive: { size, setSize, hitbox, setHitbox },
  }
  createEffect(() => {
    Object.assign(node.hitbox, props.trigger)
    node.size.width = radius * 2
    node.size.height = height * 2
    setSize({ ...node.size })
    setHitbox({ x1: props.x - radius, x2: props.x + radius, y1: props.y - height, y2: props.y + height })
  })

  gameState.scene(sceneName).nodes.registerSlot(id, 'marker', () => (
    <Show
      when={props.pip}
      fallback={
        <EventMarker
          {...props}
          worldUnitX={gameState.scene(sceneName).static.worldUnitX}
          worldUnitY={gameState.scene(sceneName).static.worldUnitY}
        />
      }
    >
      {props.children}
    </Show>
  ))
  return null
}

function EventMarker(props: ParentProps<{ id: string; worldUnitX: number; worldUnitY: number; locked?: boolean }>) {
  const { interaction, player } = useGlobalState()
  const { id, node } = useInteractiveNode<'popover'>()
  const delay = random(1, 10)
  const [offscreen, setOffscreen] = createSignal(false)
  let rootRef: HTMLDivElement | undefined

  useMarkerSounds(node)

  onMount(() => {
    if (!rootRef || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        // On a busy page several arrive at once, the oldest first.
        const entry = entries.at(-1)
        if (entry) setOffscreen(!entry.isIntersecting)
      },
      { rootMargin: '200px' },
    )
    observer.observe(rootRef)
    onCleanup(() => observer.disconnect())
  })

  const action = createMemo(() => {
    const data = interaction.data()
    if (isMarkerAction(data) === false) return
    return node.collided() && data.nodeId === id ? data : undefined
  })

  const near = createMemo(() => {
    if (node.collided() || offscreen()) return false
    const dx = Math.abs((player.floorPosition().x - node.data.marker.x) * props.worldUnitX)
    return dx < NEAR_DISTANCE_PX
  })

  const orbTranslate = createMemo(() => {
    if (!node.collided()) return undefined
    const pos = player.floorPosition()
    const dx = (pos.x - node.data.marker.x) * props.worldUnitX
    const dy = (pos.y - node.data.marker.y) * props.worldUnitY
    return `${dx.toFixed(1)}px ${dy.toFixed(1)}px 0px`
  })

  return (
    <div
      ref={rootRef}
      class="marker"
      style={{ '--depth-z': `${zFor({ footY: node.data.marker.y, worldUnitY: props.worldUnitY })}px` }}
      data-layout-id={props.id}
      data-delay={delay}
      data-collided={+node.collided()}
      data-near={+near()}
      data-offscreen={+offscreen()}
      data-locked={+player.isLocked()}
      data-disabled={props.locked ? '' : undefined}
      data-node-tx={node.data.marker.reactive.hitbox().x1}
      data-node-ty={node.data.marker.reactive.hitbox().y1}
      data-node-width={node.data.marker.reactive.size().width}
      data-node-height={node.data.marker.reactive.size().height}
    >
      <div
        class={cn('marker-stage', action()?.type === 'marker-enter' && 'marker-enter-anchor')}
        data-anchor-node-id={id}
        aria-hidden="true"
      >
        <div class="marker-floor">
          <div class="marker-spotlight">
            <div class="marker-spotlight-core" />
            <div class="marker-spotlight-edge" />
            <div class="marker-spotlight-ray-a" />
            <div class="marker-spotlight-ray-b" />
          </div>
          <div class="marker-pool" />
          <svg class="marker-rim" viewBox="0 0 184 58" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <ellipse class="marker-rim-inner" cx="92" cy="29" rx="72" ry="18.5" fill="var(--ph-mustard-yellow)" />
            <g class="marker-rim-ring">
              <path
                d="M16 30C15 16 49 8 93 9c44 1 75 9 74 20-1 12-34 21-77 20-42-1-73-9-74-19Z"
                stroke="var(--notebook-bg)"
                stroke-width="6.5"
                opacity=".9"
              />
              <path
                d="M19 29C18 17 51 10 92 11c42 1 73 8 72 18-1 11-33 19-74 18-40-1-70-8-71-18Z"
                stroke="var(--ph-mustard-yellow)"
                stroke-width="4.2"
              />
              <path
                d="M14 31C13 15 48 6 94 7c46 1 77 10 76 22-1 13-35 22-79 21-43-1-76-9-77-19Z"
                stroke="var(--marker-ink)"
                stroke-width="2.7"
                stroke-dasharray="22 8 10 6 30 8"
              />
            </g>
          </svg>
          <Show when={props.locked}>
            <LockTag />
          </Show>
          <div class="marker-void" />
          <svg
            class="marker-starburst"
            viewBox="0 0 260 100"
            stroke="var(--marker-ink)"
            stroke-linejoin="round"
            stroke-linecap="round"
          >
            <path d={star4Path(32, 46, 9)} fill="var(--ph-mustard-yellow)" stroke-width="2.4" />
            <path d={star4Path(228, 46, 9)} fill="var(--ph-mustard-yellow)" stroke-width="2.4" />
            <path d={star4Path(74, 18, 6.5)} fill="var(--notebook-bg)" stroke-width="2" />
            <path d={star4Path(186, 18, 6.5)} fill="var(--primary)" stroke-width="2" />
            <path d={star4Path(82, 82, 6)} fill="var(--notebook-bg)" stroke-width="2" />
            <path d={star4Path(178, 82, 6)} fill="var(--ph-mustard-yellow)" stroke-width="2" />
            <g stroke-width="3.2">
              <path d="M18 52l-10 2M242 52l10 2M52 24l-8-6M208 24l8-6M52 76l-8 6M208 76l8 6" />
            </g>
          </svg>
        </div>

        <div class="marker-motes">
          <Show
            when={props.locked}
            fallback={
              <svg viewBox="0 0 180 180" stroke="var(--marker-ink)" stroke-linejoin="round">
                <path
                  class="marker-mote marker-mote-1"
                  d={star4Path(88, 122, 16)}
                  fill="var(--ph-mustard-yellow)"
                  stroke-width="3"
                />
                <path
                  class="marker-mote marker-mote-2"
                  d={star4Path(56, 134, 10.5)}
                  fill="var(--notebook-bg)"
                  stroke-width="2.4"
                />
                <path
                  class="marker-mote marker-mote-3"
                  d={star4Path(122, 132, 9.5)}
                  fill="var(--primary)"
                  stroke-width="2.3"
                />
                <circle
                  class="marker-mote marker-mote-4"
                  cx="72"
                  cy="144"
                  r="4.5"
                  fill="var(--notebook-bg)"
                  stroke-width="2"
                />
                <circle
                  class="marker-mote marker-mote-5"
                  cx="108"
                  cy="142"
                  r="4"
                  fill="var(--ph-mustard-yellow)"
                  stroke-width="2"
                />
              </svg>
            }
          >
            <LockedMotes />
          </Show>
        </div>

        <div class="marker-orb marker-orb-1" style={{ translate: orbTranslate() }}>
          <div class="marker-orb-vis">
            <div class="marker-orb-x">
              <div class="marker-orb-y">
                <svg width="36" height="36" viewBox="-18 -18 36 36" stroke="var(--marker-ink)" stroke-linejoin="round">
                  <path d={star4Path(0, 0, 14)} fill="var(--ph-mustard-yellow)" stroke-width="2.8" />
                </svg>
              </div>
            </div>
          </div>
        </div>
        <div class="marker-orb marker-orb-2" style={{ translate: orbTranslate() }}>
          <div class="marker-orb-vis">
            <div class="marker-orb-x">
              <div class="marker-orb-y">
                <svg width="28" height="28" viewBox="-14 -14 28 28" stroke="var(--marker-ink)" stroke-linejoin="round">
                  <path d={star4Path(0, 0, 10.5)} fill="var(--notebook-bg)" stroke-width="2.4" />
                </svg>
              </div>
            </div>
          </div>
        </div>
        <div class="marker-orb marker-orb-3" style={{ translate: orbTranslate() }}>
          <div class="marker-orb-vis">
            <div class="marker-orb-x">
              <div class="marker-orb-y">
                <svg width="24" height="24" viewBox="-12 -12 24 24" stroke="var(--marker-ink)" stroke-linejoin="round">
                  <path d={star4Path(0, 0, 8.5)} fill="var(--primary)" stroke-width="2.2" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
      {props.children}
    </div>
  )
}

function useMarkerSounds(node: InteractiveNode) {
  createEffect(
    on(node.collided, (collided, previous) => {
      if (previous != null) SOUNDS.effects[collided ? 'markerEnter' : 'markerLeave'].play()
    }),
  )
}

export function Pip(props: {
  id: string
  x: number
  y: number
  label: string
  preferNearest?: boolean
  visited?: boolean
  onInteract?: () => void
  goTo?: CurrentScene
}) {
  const { player, interaction, gameState } = useGlobalState()
  const { id, node } = useInteractiveNode<'popover'>()
  const fromScene = useSceneContext()
  const sceneChange = useSceneChange()
  const busy = () => player.isLocked() || interaction.isActive()
  useMarkerSounds(node)
  const scene = gameState.scene(fromScene)
  const near = createMemo(
    () => node.collided() && !busy() && (!props.preferNearest || isNearest(node, player.floorPosition().x, scene)),
  )
  // Keeps the label on screen. It stays put while it fades out.
  const cameraX = createMemo((previous: number) => {
    framing.layout()
    if (!near()) return previous
    return Math.round(getCameraOffset(player.floorPosition(), scene) * scene.static.worldUnitX)
  }, 0)
  const activate = () => {
    if (!near()) return
    if (props.goTo) void sceneChange({ nodeId: id, goTo: props.goTo, fromScene })
    else props.onInteract?.()
  }
  return (
    <div
      data-marker-pip
      data-layout-id={props.id}
      data-anchor-node-id={id}
      data-surface="scenery"
      data-state={near() ? 'near' : props.visited ? 'visited' : 'idle'}
      data-kind={props.goTo ? 'exit' : 'stop'}
      style={{
        '--pip-x': String(props.x),
        '--pip-y': String(props.y),
        '--camera-x': `${cameraX()}px`,
        translate: `0 0 ${zFor({ footY: props.y, worldUnitY: scene.static.worldUnitY })}px`,
        '--chip-lift': String(scene.static.playerHeight),
      }}
    >
      <span data-pip aria-hidden="true">
        {props.goTo ? '←' : props.visited && !near() ? <span>✓</span> : null}
      </span>
      <span data-chip aria-hidden={!near()}>
        <span data-chip-label>{props.label}</span>
        <KeycapButton.Keycap size="sm" hotkey="E" disabled={!near()} onPress={activate} />
      </span>
      <button
        type="button"
        data-hit
        class="sr-only-focusable"
        disabled={!near()}
        aria-label={props.label}
        onClick={activate}
      />
    </div>
  )
}

export function isNearest(node: InteractiveNodeOf<'popover'>, playerX: number, scene: SceneCache) {
  const x = node.data.marker.x
  const distance = Math.abs(x - playerX)
  for (const candidate of scene.nodes.byType('popover').values()) {
    if (!candidate.collided()) continue
    const otherX = candidate.data.marker.x
    const otherDistance = Math.abs(otherX - playerX)
    if (otherDistance < distance || (otherDistance === distance && otherX < x)) return false
  }
  return true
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
                if (!isNearest(node, player.x, gameState.scene(sceneName))) return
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
