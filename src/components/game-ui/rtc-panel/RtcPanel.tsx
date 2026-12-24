import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { PhoneIcon, PhoneIncomingIcon } from 'lucide-solid'
import { Show } from 'solid-js'
import '../chrome.css'
import { WindowBar } from '../WindowBar'
import '../windows.css'
import { CallControls } from './CallControls'
import { CallStage } from './CallMedia'
import { useCall } from './useCall'

/** The call outside of the phone: in a window that can be moved, or on the whole screen. */
export function RtcPanel(props: { place: 'classic' | 'full' }) {
  const call = useCall()
  return (
    <Show when={call.there()}>
      <section
        class="ink-window call-window on-paper"
        data-surface="paper"
        data-status={call.status()}
        aria-label={`Call with ${call.them()?.fullname ?? ''}`}
      >
        <WindowBar>
          <span class="phone">
            <Show when={call.isIncoming()} fallback={<PhoneIcon aria-hidden="true" />}>
              <PhoneIncomingIcon aria-hidden="true" />
            </Show>
          </span>
          <div class="who">
            <h2 title={call.them()?.fullname}>{call.them()?.fullname}</h2>
            <CallState class="state" />
          </div>
        </WindowBar>
        <CallStage />
        <BlockedMicrophone />
        <CallControls place={props.place} />
      </section>
    </Show>
  )
}

/** Not announced every second. */
export function CallState(props: { class?: string }) {
  const call = useCall()
  return (
    <p class={props.class} role={call.isLive() ? 'timer' : 'status'}>
      {call.state()}
    </p>
  )
}

export function BlockedMicrophone() {
  const { rtc } = useGlobalState()
  return (
    <Show when={rtc.audioPermissions() === 'denied'}>
      <p class="blocked">Your browser blocks the microphone. Allow it for this page to talk.</p>
    </Show>
  )
}
