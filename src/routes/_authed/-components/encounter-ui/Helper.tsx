import { createEffect, createSignal, For, Index, onCleanup, Show, type JSX } from 'solid-js'
import { registerEncounterSlot, useEncounterUi, useInteractiveNode } from '../interactive-layer/context'
import { introGuide } from '../introGuide'
import { ChoiceRow, type Choice } from './Choice'
import { encounterPrefs } from './encounterPrefs'
import { HintView } from './Hint'
import { Speech } from './Speech'

type HelperProps = {
  /** The behaviour of the layout element that is talking, see `helperPieces.ts`. */
  piece: string
  head: string
  line: JSX.Element
  choices: readonly Choice[]
}

/** Turning a tip off right after it appears is always an accident. */
const SETTLE_MS = 400

/** What a hog on the street says when the player comes by. The hog itself is part of the scene's layout. */
export function Helper(props: HelperProps) {
  const { id } = useInteractiveNode()
  return registerEncounterSlot('helper', () => (
    <Speech speaker={{ piece: props.piece }}>
      <Show when={!encounterPrefs.tipHidden(id)} fallback={<Reminder {...props} />}>
        <Tip {...props} />
      </Show>
    </Speech>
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
        {/* On the walk, Esc ends the walk. */}
        <For each={props.choices.filter((choice) => choice.key !== 'Escape' || !introGuide.active())}>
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
