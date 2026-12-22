import { createEffect, createMemo, createSignal, For, Index, onCleanup, Show, type JSX } from 'solid-js'
import { assets, type RouteAsset } from '@/routeAssets.gen'
import { framing } from '../framing/framing'
import { getCameraOffset } from '../GameState'
import { useGlobalState } from '../GlobalStateContext'
import { registerEncounterSlot, useEncounterUi, useInteractiveNode } from '../interactive-layer/context'
import { useSceneContext } from '../Scene.context'
import { ChoiceRow, type Choice } from './Choice'
import { encounterPrefs } from './encounterPrefs'
import { HintView } from './Hint'
import { placeSpeech } from './placeSpeech'

type HelperProps = {
  /** The behaviour of the layout element that is talking, see `helperPieces.ts`. */
  piece: string
  head: string
  line: JSX.Element
  choices: readonly Choice[]
}

const catalog: Record<string, Record<string, RouteAsset>> = assets
/** Turning a tip off right after it appears is always an accident. */
const SETTLE_MS = 400
/** The height the view switcher takes, in px. */
const SWITCHER = 40

/** What a hog on the street says when the player comes by. The hog itself is part of the scene's layout. */
export function Helper(props: HelperProps) {
  const { id } = useInteractiveNode()
  return registerEncounterSlot('helper', () => (
    <SpeechBubble piece={props.piece}>
      <Show when={!encounterPrefs.tipHidden(id)} fallback={<Reminder {...props} />}>
        <Tip {...props} />
      </Show>
    </SpeechBubble>
  ))
}

function Tip(props: HelperProps) {
  const { active } = useEncounterUi()
  const [settled, setSettled] = createSignal(false)
  createEffect(() => {
    setSettled(false)
    if (!active()) return
    const timer = setTimeout(() => setSettled(true), SETTLE_MS)
    onCleanup(() => clearTimeout(timer))
  })
  return (
    <div class="balloon ready" role="note">
      <h3>{props.head}</h3>
      <p>{props.line}</p>
      <div class="choices">
        <For each={props.choices}>
          {(choice, index) => (
            <ChoiceRow
              choice={choice}
              index={index()}
              enabled={(choice.key !== 'Q' && choice.key !== 'Escape') || settled()}
            />
          )}
        </For>
      </div>
    </div>
  )
}

/** They know the tip already: only the key is left. */
function Reminder(props: HelperProps) {
  return (
    <>
      <HintView
        choice={props.choices.find((choice) => !choice.hidden && choice.key !== 'Escape' && choice.key !== 'Q')}
      />
      <For each={props.choices.filter((choice) => choice.hidden)}>{(choice) => <ChoiceRow choice={choice} />}</For>
    </>
  )
}

/** Sits next to a piece of the scenery and follows it, wherever the layout editor puts it. */
function SpeechBubble(props: { piece: string; children: JSX.Element }) {
  const { gameState, player } = useGlobalState()
  const { node } = useInteractiveNode<'popover'>()
  const sceneName = useSceneContext()
  const cache = gameState.scene(sceneName)
  const { worldUnitX, worldUnitY, playerHeight } = cache.static
  const [size, setSize] = createSignal<{ width: number; height: number }>()

  /** In scene px. Without the piece, the player's own spot has to do. */
  const speaker = createMemo(() => {
    const element = gameState
      .renderedLayout()
      ?.layout.snapshot.elements.find(
        (element) =>
          element.kind === 'asset' && !element.disabled && (element.behaviour ?? element.id) === props.piece,
      )
    if (element?.kind === 'asset') {
      const image = element.upload ?? catalog[element.routeId]?.[element.asset]?.size
      if (image)
        return {
          x: element.x * worldUnitX,
          y: element.y * worldUnitY,
          width: (element.width ?? image.width) * element.scale,
          height: (element.height ?? image.height) * element.scale,
        }
    }
    const { x, y } = node.data.marker
    return { x: x * worldUnitX - 60, y: (y - playerHeight) * worldUnitY, width: 120, height: playerHeight * worldUnitY }
  })

  // Plain numbers: nothing on the page is measured while the player walks.
  const speech = createMemo(() => {
    const layout = framing.layout()
    const bubble = size()
    if (!layout || !bubble) return undefined
    const { scale, sky, stage } = layout
    const camera = getCameraOffset(player.floorPosition(), cache) * worldUnitX
    const { x, y, width, height } = speaker()
    return placeSpeech(
      { x: (x - camera) * scale, y: sky + y * scale, width: width * scale, height: height * scale },
      (node.data.marker.x * worldUnitX - camera) * scale,
      bubble,
      // The view switcher sits at the bottom of the street, except in the deck view.
      { width: stage.width, height: stage.height - (layout.variant === 'c' ? 0 : SWITCHER) },
    )
  })

  return (
    <div
      class="speech"
      data-side={speech()?.side}
      style={{
        visibility: speech() ? undefined : 'hidden',
        transform: `translate(${Math.round(speech()?.x ?? 0)}px, ${Math.round(speech()?.y ?? 0)}px)`,
        '--tail': `${Math.round(speech()?.tail ?? 0)}px`,
      }}
      ref={(el) => {
        const observer = new ResizeObserver(() => setSize({ width: el.offsetWidth, height: el.offsetHeight }))
        observer.observe(el)
        onCleanup(() => observer.disconnect())
      }}
    >
      {props.children}
    </div>
  )
}

/** The words on the sign a hog holds up. */
export function PlacardText(props: { lines: readonly string[] }) {
  return (
    <div class="street-lettering placard" aria-hidden="true">
      <span>
        <Index each={props.lines}>{(line) => <b>{line()}</b>}</Index>
      </span>
    </div>
  )
}

/** The words on the blackboard of the last house. */
export function ChalkText(props: { lines: readonly string[] }) {
  return (
    <div class="street-lettering chalk" aria-hidden="true">
      <span>
        <Index each={props.lines}>{(line) => <b>{line()}</b>}</Index>
      </span>
    </div>
  )
}
