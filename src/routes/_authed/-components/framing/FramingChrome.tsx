import { clamp } from '@/lib/utils'
import { For, Show } from 'solid-js'
import { seenHalf } from '../GameState'
import { useGlobalState } from '../GlobalStateContext'
import { framing } from './framing'
import './framing.css'
import { BUILDINGS } from './street'

/** The whole street in a strip: its houses, what there is to see, the part that is on screen, and the player. */
export function StreetMap() {
  const { gameState, player } = useGlobalState()
  const scene = () => gameState.currentScene()
  const x = () => player.floorPosition().x
  const view = () => {
    // The scaled numbers are not reactive, but they only change together with the layout.
    framing.layout()
    const half = seenHalf(gameState.scene(scene()))
    return { left: clamp(0, x() - half, 100 - half * 2), width: half * 2 }
  }
  return (
    <div class="street-map" aria-hidden="true">
      <Show when={scene() === 'main'}>
        <For each={BUILDINGS}>
          {(building) => <i style={{ flex: `${building.width} 0 0`, background: building.wall, '--roof': building.height / 270 }} />}
        </For>
      </Show>
      <For each={gameState.encounters()}>{(encounter) => <b class="stop" style={{ left: `${encounter.x}%` }} />}</For>
      <span class="view" style={{ '--x': `${view().left}cqw`, width: `${view().width}%` }} />
      <b class="me" style={{ '--x': `${x()}cqw` }} />
    </div>
  )
}
