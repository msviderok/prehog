import { Show } from 'solid-js'
import { framing } from './framing'
import './framing.css'
import { EDGES } from './street'
import streetEnd from './street-end.png'
import streetStart from './street-start.png'
import streetTop from './street-top.png'

/**
 * What lies above and below the scene when the window on a phone is taller than it. Nothing is drawn here: the top row
 * of the street's picture is stretched upwards, so walls and windows just turn out taller. The first and the last column go on to the sides.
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
      {/* The camera goes past the end to make room for the phone, and past both when the bars zoom out. */}
      <Show when={framing.layout()?.frame !== 'deck'}>
        <div
          class="beyond start"
          aria-hidden="true"
          style={{ background: edges()?.end ?? `url(${streetStart}) 0 0 / auto 100% repeat-x` }}
        />
        <div
          class="beyond end"
          aria-hidden="true"
          style={{ background: edges()?.end ?? `url(${streetEnd}) 0 0 / auto 100% repeat-x` }}
        />
      </Show>
    </>
  )
}
