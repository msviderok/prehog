import { Show } from 'solid-js'
import { ChoiceRow, type Choice } from './Choice'
import { registerEncounterSlot } from '../interactive-layer/context'

export function Hint(props: { choice: Choice }) {
  return registerEncounterSlot('hint', () => <HintView choice={props.choice} />)
}

export function HintView(props: { choice?: Choice }) {
  return (
    <Show
      when={props.choice}
      fallback={
        <div class="hint">
          <kbd class="k">→</kbd>The end
        </div>
      }
    >
      {(choice) => <ChoiceRow choice={choice()} hint />}
    </Show>
  )
}
