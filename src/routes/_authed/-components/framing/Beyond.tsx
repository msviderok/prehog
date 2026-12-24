import { Show } from 'solid-js'
import { framing } from './framing'
import './framing.css'
import { EDGES } from './street'
import streetEnd from './street-end.png'
import streetTop from './street-top.png'

/**
 * What lies above and below the scene when the window on a phone is taller than it. Nothing is drawn here: the top row
 * of the street's picture is stretched upwards, so walls and windows just turn out taller. The last column goes on to the right behind the phone.
 * Lives inside the scene, so it moves with the camera. The scene's own picture is never touched.
 */
export function Beyond(props: { scene: CurrentScene }) {
  const edges = () => (props.scene === 'main' ? undefined : EDGES[props.scene])
  return (
    <>
      <Show when={(framing.layout()?.sky ?? 0) + (framing.layout()?.road ?? 0) > 0}>
        <div
          class="beyond sky"
          aria-hidden="true"
          style={edges() ? { background: edges()!.above } : { 'background-image': `url(${streetTop})` }}
        />
        <div class="beyond road" aria-hidden="true" style={{ background: edges()?.below }} />
      </Show>
      {/* The camera goes past the end to make room for the phone. */}
      <Show when={framing.layout()?.frame !== 'deck'}>
        <div
          class="beyond end"
          aria-hidden="true"
          style={{ background: edges()?.end ?? `url(${streetEnd}) 0 0 / 100% 100%` }}
        />
      </Show>
    </>
  )
}
