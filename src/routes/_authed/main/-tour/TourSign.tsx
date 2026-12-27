import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { phone } from '@/components/game-ui/phone/phone'
import { mayToggle } from '@/components/game-ui/phone/usePhoneKeys'
import { onCleanup, onMount, Show } from 'solid-js'
import { useGlobalState } from '../../-components/GlobalStateContext'
import { introGuide } from '../../-components/introGuide'
import './hawg.css'

/** Hangs over the street, and in the rooms, for as long as the walk takes. The way out is always on it. */
export function TourSign() {
  const { interaction } = useGlobalState()
  /** Keys act when they come up. The Esc that closes a dialog or the phone must not end the walk as well. */
  let free = false
  onMount(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.repeat) free = !interaction.isActive() && !phone.isOpen() && mayToggle(event)
    }
    window.addEventListener('keydown', down, true)
    onCleanup(() => window.removeEventListener('keydown', down, true))
  })
  return (
    <Show when={introGuide.active() && !interaction.isActive()}>
      <div class="tour-sign" data-encounter-ui data-surface="scenery">
        <div class="board ready">
          <span class="title">On tour with Hawg</span>
          <KeycapButton.Keycap
            class="choice"
            type="button"
            hotkey="Escape"
            label="Esc"
            onPress={(event) => {
              if (event instanceof KeyboardEvent && !free) return
              introGuide.leave()
            }}
          >
            <span class="lbl">End tour</span>
          </KeycapButton.Keycap>
        </div>
      </div>
    </Show>
  )
}
