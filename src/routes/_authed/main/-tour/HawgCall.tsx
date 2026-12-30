import { useGlobalState } from '../../-components/GlobalStateContext'
import { introGuide } from '../../-components/introGuide'
import { phone } from '@/components/game-ui/phone/phone'
import { createEffect, createSignal, onCleanup, Show } from 'solid-js'
import './hawg.css'

const CALLS: Partial<Record<CurrentScene, string>> = {
  experience: 'Scan any sign to open its site. I’m outside when you’re done.',
  application: 'The crew takes it from here. I’m outside, not touching anything.',
}

/** He doesn't come into the rooms. He calls once, says one thing, and hangs up. */
export function HawgCall() {
  const { player } = useGlobalState()
  const [text, setText] = createSignal<string>()
  createEffect(() => {
    const scene = introGuide.active() ? introGuide.visiting() : undefined
    const call = scene && CALLS[scene]
    if (!call) return setText(undefined)
    // First they climb out of the hole.
    if (player.isLocked() && !text()) return
    setText(call)
    const timer = setTimeout(() => setText(undefined), 8000)
    onCleanup(() => clearTimeout(timer))
  })
  return (
    <Show when={!phone.isOpen() && text()}>
      <div class="hawg-call" data-encounter-ui data-surface="scenery" role="status">
        <div class="balloon">
          <span class="from">Hawg, calling</span>
          {text()}
        </div>
      </div>
    </Show>
  )
}
