import { sound } from '@/audio/sound'
import { ChevronLeftIcon, Volume2Icon, VolumeXIcon, XIcon } from 'lucide-solid'
import { Show } from 'solid-js'
import { Dock } from './Home'
import { Logo } from './looks'
import { phone } from './phone'
import { useClock } from './useClock'

/**
 * The right edge of a screen of the Doo-Oh: the time and all of the buttons, one below the other. It is a part of the
 * screen. `rail` gets the place where the app on the big screen puts its own buttons.
 */
export function Strip(props: { rail?: (element: HTMLElement) => void }) {
  const now = useClock()
  const home = () => phone.route().app === 'home'
  return (
    <div class="strip">
      <Show when={!props.rail}>
        <span class="lens" aria-hidden="true" />
      </Show>
      <span class="time">{now()}</span>
      <span class="ring" aria-hidden="true">
        <Show when={sound.on()} fallback={<VolumeXIcon />}>
          <Volume2Icon />
        </Show>
      </span>
      <Show when={!home()}>
        <button type="button" class="round" data-key="chin-back" aria-label="Back" onClick={() => phone.back()}>
          <ChevronLeftIcon aria-hidden="true" />
        </button>
      </Show>
      <Show when={props.rail}>{(rail) => <div class="pill rail" ref={(element) => rail()(element)} />}</Show>
      <span class="space" />
      <Show when={!props.rail && home()}>
        <div class="pill dock">
          <Dock />
        </div>
      </Show>
      <div class="pill">
        <Show when={!home()}>
          <button
            type="button"
            data-key="chin-home"
            aria-label="Home screen"
            title="Home screen"
            onClick={() => phone.home()}
          >
            <Logo />
          </button>
        </Show>
        <button
          type="button"
          data-key="chin-close"
          aria-label="Put the phone away"
          title="Put away"
          onClick={() => phone.close()}
        >
          <XIcon aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
