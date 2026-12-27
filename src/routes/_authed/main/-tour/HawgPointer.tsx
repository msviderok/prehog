import { createMemo, Show } from 'solid-js'
import { inView, useSpeaker, useStreet } from '../../-components/encounter-ui/Speech'
import { within } from '../../-components/encounter-ui/placeSpeech'
import { introGuide } from '../../-components/introGuide'
import { cast } from '../-cast'
import { useGuide } from './guide'
import hawg from '../-assets/experience.png'

/** At the edge of the street, on the side where he is, while the two of you walk and he is out of view. */
export function HawgPointer() {
  const guide = useGuide()
  const { view } = useStreet()
  const standing = useSpeaker(() => cast.hawg)
  const place = createMemo(() => {
    const street = view()
    if (!street || !introGuide.active() || !guide.away() || guide.busy()) return
    const { box } = standing()
    const he = street.box({ ...box, x: box.x + guide.walked() })
    if (inView(he, street.stage)) return
    return {
      side: he.x < 0 ? 'left' : 'right',
      // Next to his face, which is in the upper half of him.
      y: Math.round(within(150, he.y + he.height * 0.34, street.stage.height - 130)),
    }
  })
  // Its own memo, so it only pops up again when he changes sides.
  const side = createMemo(() => place()?.side)
  return (
    <Show when={side()} keyed>
      {(side) => (
        <div
          class="hawg-pointer"
          data-side={side}
          style={{ top: `${place()?.y ?? 0}px` }}
          role="img"
          aria-label={`Hawg is further to the ${side}`}
        >
          <div class="pin">
            <div class="face" style={{ 'background-image': `url(${hawg})` }} />
          </div>
          <span class="name">{cast.hawg.name}</span>
        </div>
      )}
    </Show>
  )
}
