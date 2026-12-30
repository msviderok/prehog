import { CheckIcon } from 'lucide-solid'
import { Show } from 'solid-js'
import { ChoiceRow, type Choice } from '../-components/encounter-ui/Choice'
import { Speech } from '../-components/encounter-ui/Speech'
import { registerEncounterSlot } from '../-components/interactive-layer/context'
import './-stage-card.css'

/** What an Experience Stage is about, next to its hedgehog. */
export function StageCard(props: {
  /** The behaviour of the layout element it belongs to. */
  piece: string
  title: string
  hook: string
  scanned?: boolean
  choice: Choice
}) {
  return registerEncounterSlot('helper', () => (
    <Speech speaker={{ piece: props.piece }}>
      <div class="balloon ready stage-card" role="note">
        <h3>{props.title}</h3>
        <p>{props.hook}</p>
        <div class="choices">
          <ChoiceRow choice={props.choice} />
          <Show when={props.scanned}>
            <span class="scanned">
              <CheckIcon aria-hidden="true" />
              Scanned
            </span>
          </Show>
        </div>
      </div>
    </Speech>
  ))
}
