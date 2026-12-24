import { framing } from '@/routes/_authed/-components/framing/framing'
import { StreetMap } from '@/routes/_authed/-components/framing/FramingChrome'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { SmartphoneIcon } from 'lucide-solid'
import { Show } from 'solid-js'
import './deck-controls.css'
import { DPad } from './DPad'
import { news } from './phone/news'
import { phone } from './phone/phone'

/**
 * The split screen only: a handheld console below the street. Its display is the little street, then comes the button
 * that takes out the phone, then what you play with. The phone covers all of it.
 */
export function DeckControls() {
  const { dialog } = useGlobalState()
  const pad = () => framing.layout()?.pad
  return (
    <Show when={framing.layout()?.frame === 'deck'}>
      {/* On a phone the stick comes up wherever the thumb lands. Next to a cross that would be an accident. */}
      <div
        class="console"
        data-no-drag={pad() === 'cross' ? '' : undefined}
        data-away={dialog.isOpen() ? '' : undefined}
        inert={phone.isOpen()}
      >
        <div class="display" aria-hidden="true">
          <span class="badge">Prehog Portable</span>
          <i class="lamp" />
          <StreetMap />
        </div>
        <div class="deck-controls" data-surface="scenery" data-interactive="true">
          <button
            type="button"
            class="ink-button gold"
            data-key="phone"
            aria-haspopup="dialog"
            onClick={() => phone.open()}
          >
            <SmartphoneIcon aria-hidden="true" />
            Phone
            <Show when={news.count()}>
              {(count) => (
                <span class="count">
                  {count()}
                  <span class="sr-only"> new</span>
                </span>
              )}
            </Show>
          </button>
        </div>
        <div class="deck">
          <Show when={pad() === 'cross'} fallback={<div class="pad" aria-hidden="true" />}>
            <DPad />
          </Show>
          <Grille />
          <Show when={pad() === 'cross'} fallback={<JumpButton class="rubber jump" />}>
            <div class="actions">
              <InteractButton />
              <JumpButton class="action" key="A" />
            </div>
          </Show>
        </div>
      </div>
    </Show>
  )
}

function JumpButton(props: { class: string; key?: string }) {
  const { player } = useGlobalState()
  return (
    <button
      type="button"
      class={props.class}
      title="Jump (Space)"
      // Right away and not on release, like any console. A click without a pointer comes from a keyboard.
      onPointerDown={(event) => event.button === 0 && player.jump()}
      onClick={(event) => event.detail === 0 && player.jump()}
      onMouseDown={keepFocus}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Show when={props.key} fallback="Jump">
        <b class="rubber">{props.key}</b>
        <span>Jump</span>
      </Show>
    </button>
  )
}

function InteractButton() {
  const { popover, interaction } = useGlobalState()
  return (
    <button
      type="button"
      class="action"
      title="Interact (E)"
      data-ready={popover.isOpen() && !interaction.isActive() ? '' : undefined}
      onClick={pressE}
      onMouseDown={keepFocus}
      onContextMenu={(event) => event.preventDefault()}
    >
      <b class="rubber">B</b>
      <span>Interact</span>
    </button>
  )
}

/** B is the E key. Everything on the street listens to that already, and knows which of them is the nearest. */
function pressE() {
  for (const type of ['keydown', 'keyup'])
    document.body.dispatchEvent(
      new KeyboardEvent(type, { key: 'e', code: 'KeyE', bubbles: true, cancelable: true, composed: true }),
    )
}

/** Otherwise Space would press the button that was clicked last instead of jumping. */
const keepFocus = (event: MouseEvent) => event.preventDefault()

/** The slots of a speaker. */
function Grille() {
  const slots = Array.from({ length: 6 }, (_, i) => `M${12 + i * 17} 50 ${28 + i * 17} 10`).join('')
  return (
    <svg class="grille" viewBox="0 0 125 60" aria-hidden="true">
      <path class="shine" d={slots} transform="translate(1.5 2)" />
      <path d={slots} />
    </svg>
  )
}
