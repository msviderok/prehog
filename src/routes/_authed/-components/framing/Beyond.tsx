import { For, Show } from 'solid-js'
import { framing } from './framing'
import './framing.css'
import { BUILDINGS, EDGES } from './street'
import streetTop from './street-top.png'

/**
 * What lies above and below the scene when the stage is taller than it: roofs and sky, then the curb and the road.
 * Lives inside the scene, so it moves with the camera. The scene's own picture is never touched.
 */
export function Beyond(props: { scene: CurrentScene }) {
  const edges = () => (props.scene === 'main' ? undefined : EDGES[props.scene])
  return (
    <Show when={(framing.layout()?.sky ?? 0) + (framing.layout()?.road ?? 0) > 0}>
      <div class="beyond sky" aria-hidden="true" style={{ background: edges()?.above }}>
        <Show when={!edges()}>
          <svg class="clouds" viewBox="0 0 2400 200" width="9600" height="200" preserveAspectRatio="none">
            <defs>
              <pattern id="beyond-clouds" width="600" height="200" patternUnits="userSpaceOnUse">
                <path d="M60 120q-26 0-26-20t28-20q8-34 44-34 30 0 40 24 40-8 44 24 30 0 30 14t-26 12Z" />
                <path d="M392 62q-18 0-18-13t20-14q8-20 30-18 20 0 26 16 30-4 32 15 18 2 16 8t-18 6Z" />
              </pattern>
            </defs>
            <rect width="2400" height="200" fill="url(#beyond-clouds)" />
          </svg>
          <For each={BUILDINGS}>
            {(building) => (
              <div
                class="roof"
                style={{
                  '--wall': building.wall,
                  left: `${building.x}px`,
                  width: `${building.width}px`,
                  height: `${building.height}px`,
                }}
              >
                <div
                  class="windows"
                  style={{ 'background-image': `url(${streetTop})`, 'background-position-x': `${-building.x}px` }}
                />
              </div>
            )}
          </For>
        </Show>
      </div>
      <div class="beyond road" aria-hidden="true" style={{ background: edges()?.below }}>
        <Show when={!edges()}>
          <div class="curb" />
          <div class="asphalt" />
        </Show>
      </div>
    </Show>
  )
}
