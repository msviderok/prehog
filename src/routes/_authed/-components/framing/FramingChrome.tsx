import { clamp } from '@/lib/utils'
import { For, Show } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { framing, type FramingVariant } from './framing'
import './framing.css'
import { BUILDINGS } from './street'

/** The framed window only: the little street below it, and the place for the thumbs. */
export function FramingChrome() {
  const { interaction } = useGlobalState()
  return (
    <Show when={framing.layout()?.frame === 'deck'}>
      <Show when={!interaction.isActive()}>
        <StreetMap />
      </Show>
      <div data-deck class="deck">
        <div class="pad" aria-hidden="true" />
      </div>
    </Show>
  )
}

function StreetMap() {
  const { gameState, player } = useGlobalState()
  const scene = () => gameState.currentScene()
  const x = () => player.floorPosition().x
  const view = () => {
    // The scaled numbers are not reactive, but they only change together with the layout.
    framing.layout()
    const half = gameState.scene(scene()).scaled.s50WU
    return { left: clamp(0, x() - half, 100 - half * 2), width: half * 2 }
  }
  return (
    <div class="street-map" aria-hidden="true">
      <Show when={scene() === 'main'}>
        <For each={BUILDINGS}>
          {(building) => <i style={{ flex: `${building.width} 0 0`, background: building.wall }} />}
        </For>
      </Show>
      <For each={gameState.encounters()}>{(encounter) => <b class="stop" style={{ left: `${encounter.x}%` }} />}</For>
      <span class="view" style={{ '--x': `${view().left}cqw`, width: `${view().width}%` }} />
      <b class="me" style={{ '--x': `${x()}cqw` }} />
    </div>
  )
}

const NAMES: Record<FramingVariant, string> = { a: 'Classic', b: 'Full street', c: 'Framed window' }

/** What each one does to the screen: a street in the middle, a street with sky and road, a window above the controls. */
const PICTURES: Record<FramingVariant, string> = {
  a: '<path class="ground" d="M2 5h16v10H2Z" /><path d="M2 5h16M2 15h16" />',
  b: '<path class="ground" d="M2 11h16v7H2Z" /><path d="M2 11h3V6h5v5h2V4h4v7h2" />',
  c: '<path class="ground" d="M5 3h10v8H5Z" /><path d="M5 3h10v8H5Z" /><circle cx="6.5" cy="15.5" r="1.6" /><path d="M12 15.5h3" />',
}

/** Always there, so nobody is stuck with a view they don't like. The choice is remembered. */
export function FramingSwitcher() {
  const { gameState } = useGlobalState()
  return (
    <div class="framing-switcher" data-interactive="true" role="group" aria-label="View">
      <For each={framing.choices()}>
        {(variant) => (
          <button
            type="button"
            data-variant={variant}
            title={NAMES[variant]}
            aria-label={NAMES[variant]}
            aria-pressed={framing.layout()?.variant === variant}
            onClick={(event) => {
              framing.choose(variant)
              gameState.resizeFrame()
              // Otherwise Space would press this again instead of jumping.
              event.currentTarget.blur()
            }}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true" innerHTML={PICTURES[variant]} />
          </button>
        )}
      </For>
    </div>
  )
}
