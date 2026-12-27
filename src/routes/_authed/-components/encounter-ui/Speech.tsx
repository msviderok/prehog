import { createMemo, createSignal, onCleanup, Show, type Accessor, type JSX } from 'solid-js'
import { assets, type RouteAsset } from '@/routeAssets.gen'
import { engine } from '@/components/game-ui/engine'
import { framing } from '../framing/framing'
import { getCameraOffset } from '../GameState'
import { useGlobalState } from '../GlobalStateContext'
import { useInteractiveNodeContext } from '../interactive-layer/context'
import { useSceneContext } from '../Scene.context'
import type { Speaker } from '../sceneRegistry'
import { EDGE, placeSpeech, within } from './placeSpeech'

const catalog: Record<string, Record<string, RouteAsset>> = assets
/** The height the phone in the corner takes, in px. */
const CORNER = 70
/** Room for the name between somebody's head and what they say. The name overlaps the edge of the bubble. */
const NAME = 40

type Size = { width: number; height: number }

/** The box around a silhouette. `outline` only has absolute `x y` pairs in it. */
function bounds(outline: string) {
  const numbers = outline.match(/[\d.]+/g)!.map(Number)
  const xs = numbers.filter((_, index) => index % 2 === 0)
  const ys = numbers.filter((_, index) => index % 2 === 1)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

/** From the px of the scene to the px of the visible street. Plain numbers: nothing on the page is measured. */
export function useStreet() {
  const { gameState, player } = useGlobalState()
  const cache = gameState.scene(useSceneContext())
  const { worldUnitX, worldUnitY, playerWidth, playerHeight } = cache.static
  const view = createMemo(() => {
    const layout = framing.layout()
    if (!layout) return
    const { scale, sky, stage } = layout
    const canvas = engine.camera()
    if (canvas) {
      const { x, y, zoom } = canvas
      return {
        x: (at: number) => x + at * zoom,
        box: (box: { x: number; y: number } & Size) => ({
          x: x + box.x * zoom,
          y: y + box.y * zoom,
          width: box.width * zoom,
          height: box.height * zoom,
        }),
        stage: { width: stage.width, height: stage.y * 2 + stage.height },
      }
    }
    const camera = getCameraOffset(player.floorPosition(), cache) * worldUnitX
    return {
      x: (x: number) => (x - camera) * scale,
      box: (box: { x: number; y: number } & Size) => ({
        x: (box.x - camera) * scale,
        y: sky + box.y * scale,
        width: box.width * scale,
        height: box.height * scale,
      }),
      // The phone peeks in at the bottom of the street, except above the deck.
      stage: { width: stage.width, height: stage.height - (layout.frame === 'deck' ? 0 : CORNER) },
    }
  })
  /** Where somebody with their feet at this spot is, in scene px. */
  const standing = ({ x, y }: { x: number; y: number }) => ({
    x: (x - playerWidth / 2) * worldUnitX,
    y: (y - playerHeight) * worldUnitY,
    width: playerWidth * worldUnitX,
    height: playerHeight * worldUnitY,
  })
  return { view, standing, worldUnitX, worldUnitY }
}

function useSize(): [Accessor<Size | undefined>, (el: HTMLElement) => void] {
  const [size, setSize] = createSignal<Size>()
  return [
    size,
    (el) => {
      const observer = new ResizeObserver(() => setSize({ width: el.offsetWidth, height: el.offsetHeight }))
      observer.observe(el)
      onCleanup(() => observer.disconnect())
    },
  ]
}

const at = (place: { x: number; y: number; tail?: number } | undefined) =>
  ({
    visibility: place ? undefined : 'hidden',
    transform: `translate(${Math.round(place?.x ?? 0)}px, ${Math.round(place?.y ?? 0)}px)`,
    '--tail': `${Math.round(place?.tail ?? 0)}px`,
  }) as const

/** Enough of them is on the visible street to be noticed. Both in px of the street. */
export const inView = (box: { x: number; width: number }, stage: { width: number }) =>
  box.x + box.width > 40 && box.x < stage.width - 40

type Talker = Pick<Speaker, 'piece'> & Partial<Speaker>

/** The marker it belongs to. Somebody who talks without one talks to the player, wherever that is. */
function useSpot() {
  const { player } = useGlobalState()
  const node = useInteractiveNodeContext()?.node
  return () => (node?.type === 'popover' ? node.data.marker : player.floorPosition())
}

/** Where they are, in scene px. Without their piece in the layout, the player's own spot has to do. */
export function useSpeaker(who: Accessor<Talker>) {
  const { gameState } = useGlobalState()
  const spot = useSpot()
  const { standing, worldUnitX, worldUnitY } = useStreet()
  return createMemo(() => {
    const element = gameState
      .renderedLayout()
      ?.layout.snapshot.elements.find(
        (element) => element.kind === 'asset' && !element.disabled && (element.behaviour ?? element.id) === who().piece,
      )
    const image = element?.kind === 'asset' && (element.upload ?? catalog[element.routeId]?.[element.asset]?.size)
    if (element?.kind !== 'asset' || !image) return { box: standing(spot()), headX: undefined }
    const { headX, outline } = who()
    const body = outline ? bounds(outline) : { x: 0, y: 0, width: image.width, height: image.height }
    const mirror = (x: number) => (element.flipX ? image.width - x : x)
    const x = element.x * worldUnitX
    const y = element.y * worldUnitY
    const { scale } = element
    return {
      box: {
        x: x + (element.flipX ? mirror(body.x + body.width) : body.x) * scale,
        y: y + body.y * scale,
        width: body.width * scale,
        height: body.height * scale,
      },
      headX: headX === undefined ? undefined : x + mirror(headX) * scale,
    }
  })
}

/**
 * Sits next to a piece of the scenery and follows it, wherever the layout editor puts it. Somebody with a name has it
 * over their head, with what they say on top of it.
 */
export function Speech(props: {
  speaker: Talker
  children: JSX.Element
  /** How far they have walked from their place in the layout, in scene px. */
  walked?: number
  /** Hide the bubble and name tag instead of clamping them to the screen edge when the speaker is off-screen. */
  hideOffscreen?: boolean
}) {
  const spot = useSpot()
  const { view, worldUnitX } = useStreet()
  const standing = useSpeaker(() => props.speaker)
  const speaker = createMemo(() => {
    const { box, headX } = standing()
    const walked = props.walked ?? 0
    return walked
      ? { box: { ...box, x: box.x + walked }, headX: headX === undefined ? headX : headX + walked }
      : standing()
  })
  const [size, measure] = useSize()
  const [tag, measureTag] = useSize()

  const onScreen = createMemo(() => {
    if (!props.hideOffscreen) return true
    const street = view()
    if (!street) return false
    return inView(street.box(speaker().box), street.stage)
  })

  const place = createMemo(() => {
    const street = view()
    const bubble = size()
    if (!street || !bubble || !onScreen()) return
    const box = street.box(speaker().box)
    const { headX } = speaker()
    const head = headX === undefined ? undefined : street.x(headX)
    const named = props.speaker.name !== undefined
    return placeSpeech(
      { ...box, headX: head },
      street.x(spot().x * worldUnitX),
      bubble,
      street.stage,
      named ? { above: true, gap: NAME } : undefined,
    )
  })

  /** Over the head, but never partly outside of the street. */
  const name = createMemo(() => {
    const street = view()
    const width = tag()?.width
    if (!street || !width || !onScreen()) return
    const { box, headX = box.x + box.width / 2 } = speaker()
    const head = street.x(headX)
    const x = within(EDGE + width / 2, head, street.stage.width - EDGE - width / 2)
    const most = width / 2 - 20
    return { x, y: Math.max(NAME, street.box(box).y - 8), tail: Math.max(-most, Math.min(head - x, most)) }
  })

  return (
    <>
      <div class="speech" data-side={place()?.side} style={at(place())} inert={!onScreen()} ref={measure}>
        {props.children}
      </div>
      <Show when={props.speaker.name}>
        <div class="who" style={at(name())}>
          <span ref={measureTag}>{props.speaker.name}</span>
        </div>
      </Show>
    </>
  )
}
