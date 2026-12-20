import { createSignal, onCleanup, onMount, Show, type JSX } from 'solid-js'
import { encounterPrefs } from './encounterPrefs'
import { SIGN, type SignKind } from './signKit'
import './encounter-ui.css'

export function MarqueeSign(
  props: { active: boolean; box: JSX.CSSProperties } & (
    | { kind: 'wardrobe'; tone: 'purple' | 'blue' }
    | { kind: Exclude<SignKind, 'wardrobe'>; tone?: never }
  ),
) {
  const [faces, setFaces] = createSignal<string[]>([])
  onMount(() => {
    let disposed = false
    onCleanup(() => (disposed = true))
    void document.fonts
      .load('800 64px Grandstander')
      .catch(() => [])
      .then(() => {
        if (disposed) return
        if (props.kind !== 'wardrobe') {
          setFaces([SIGN[props.kind]()])
          return
        }
        const face = `var(--wardrobe-${props.tone}-face)`
        const edge = `var(--wardrobe-${props.tone}-edge)`
        setFaces([SIGN.wardrobe(face, edge, 'Wardrobe', 'tea'), SIGN.wardrobe(face, edge, 'Closet', 'eagle')])
      })
  })

  return (
    <div data-marquee={props.kind} classList={{ lit: props.active, closet: encounterPrefs.closet() }} style={props.box}>
      <div class="tilt">
        <Show
          when={props.kind === 'wardrobe'}
          fallback={<div class="ext" data-sv={props.kind} innerHTML={faces()[0] ?? ''} />}
        >
          <div class="flipper">
            <div class="face front" aria-hidden={encounterPrefs.closet()} innerHTML={faces()[0] ?? ''} />
            <div class="face back" aria-hidden={!encounterPrefs.closet()} innerHTML={faces()[1] ?? ''} />
          </div>
        </Show>
      </div>
    </div>
  )
}
