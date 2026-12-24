import { framing } from '@/routes/_authed/-components/framing/framing'
import { MicIcon, MicOffIcon, PhoneIcon, PhoneIncomingIcon, PhoneOffIcon, PictureInPicture2Icon } from 'lucide-solid'
import { createEffect, onCleanup, onMount, Show, type JSX } from 'solid-js'
import { Portal } from 'solid-js/web'
import { CallControls, moveCall } from '../rtc-panel/CallControls'
import { CallStage } from '../rtc-panel/CallMedia'
import { BlockedMicrophone, CallState, RtcPanel } from '../rtc-panel/RtcPanel'
import { useCall } from '../rtc-panel/useCall'
import { UserAvatar } from '../UserAvatar'
import { Note } from './parts'
import { phone } from './phone'

/** The call on the phone. */
export function Call() {
  const call = useCall()
  return (
    <Show
      when={call.there()}
      fallback={
        <Note picture={<PhoneOffIcon aria-hidden="true" />} title="The call is over">
          <button type="button" class="ink-button" data-key="over" onClick={() => phone.back()}>
            Back
          </button>
        </Note>
      }
    >
      <Show
        when={phone.callPlace() === 'phone'}
        fallback={
          <Note picture={<PictureInPicture2Icon aria-hidden="true" />} title="This call is in a window">
            <button type="button" class="ink-button gold" data-key="bring-back" onClick={() => moveCall('phone')}>
              Bring it back
            </button>
          </Note>
        }
      >
        <div class="talk-bar">
          <div class="who">
            <h2 title={call.them()?.fullname}>{call.them()?.fullname}</h2>
            <CallState />
          </div>
        </div>
        <CallStage />
        <BlockedMicrophone />
        <CallControls place="phone" />
      </Show>
    </Show>
  )
}

/** Above every other screen, the way back to a call that goes on. */
export function ReturnBar() {
  const call = useCall()
  return (
    <Show when={phone.onCall() && phone.callPlace() === 'phone' && phone.route().app !== 'call' && call.there()}>
      <button
        type="button"
        class="return"
        data-key="return"
        data-ringing={call.isIncoming() ? '' : undefined}
        onClick={() => phone.go({ app: 'call' })}
      >
        <Show when={call.isIncoming()} fallback={<PhoneIcon aria-hidden="true" />}>
          <PhoneIncomingIcon aria-hidden="true" />
        </Show>
        <span class="whose">{call.them()?.fullname.split(' ')[0]}</span>
        <span>{call.state()}</span>
      </button>
    </Show>
  )
}

/** What is left of a call when the phone is in the pocket. */
export function CallStrip() {
  const call = useCall()
  const shown = () => phone.onCall() && phone.callPlace() === 'phone' && !phone.isOpen() && call.there()

  /** Space is for jumping again after a click. */
  const letGo = (event: MouseEvent) => {
    if (event.detail > 0 && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  return (
    <Show when={shown()}>
      <div
        class="hog-strip on-paper"
        role="group"
        aria-label="Call"
        data-surface="paper"
        data-interactive="true"
        on:click={letGo}
      >
        <button
          type="button"
          class="open"
          aria-label={`Show the call with ${call.them()?.fullname}`}
          disabled={!phone.available()}
          onClick={() => phone.open({ app: 'call' })}
        >
          <span class="face" data-ringing={call.isIncoming() ? '' : undefined}>
            <UserAvatar user={call.them() ?? undefined} showOnlineBadge={false} />
          </span>
          <span class="who">
            <b>{call.them()?.fullname}</b>
            <CallState />
          </span>
        </button>
        <Show
          when={call.isIncoming()}
          fallback={
            <>
              <Show when={call.isLive()}>
                <StripButton
                  label={call.microphone() ? 'Mute' : 'Unmute'}
                  onClick={() => void call.toggleMicrophone()}
                  icon={
                    <Show when={call.microphone()} fallback={<MicOffIcon aria-hidden="true" />}>
                      <MicIcon aria-hidden="true" />
                    </Show>
                  }
                />
              </Show>
              <StripButton
                class="end"
                label={call.isPreparing() ? 'Cancel' : 'End call'}
                onClick={() => (call.isPreparing() ? call.cancel() : void call.end())}
                icon={<PhoneOffIcon aria-hidden="true" />}
              />
            </>
          }
        >
          <StripButton
            class="call"
            label="Accept"
            onClick={() => {
              void call.accept()
              phone.open({ app: 'call' })
            }}
            icon={<PhoneIncomingIcon aria-hidden="true" />}
          />
          <StripButton
            class="end"
            label="Decline"
            onClick={() => void call.decline()}
            icon={<PhoneOffIcon aria-hidden="true" />}
          />
        </Show>
      </div>
    </Show>
  )
}

function StripButton(props: { class?: string; label: string; icon: JSX.Element; onClick: () => void }) {
  return (
    <button
      type="button"
      class={`window-button ${props.class ?? ''}`}
      aria-label={props.label}
      title={props.label}
      onClick={() => props.onClick()}
    >
      {props.icon}
    </button>
  )
}

/** The call on the whole screen. */
export function FullCall(props: { ref: (el: HTMLElement | undefined) => void }) {
  createEffect(() => {
    // No room for anything else than the phone.
    if (framing.layout()?.frame === 'deck' && phone.callPlace() !== 'phone') moveCall('phone')
  })
  return (
    <Show when={phone.onCall() && phone.callPlace() === 'full'}>
      <Portal>
        <Whole ref={props.ref} />
      </Portal>
    </Show>
  )
}

function Whole(props: { ref: (el: HTMLElement | undefined) => void }) {
  let root!: HTMLDivElement
  onMount(() => {
    props.ref(root)
    root.querySelector<HTMLElement>('[data-key="to-phone"]')?.focus()
  })
  onCleanup(() => props.ref(undefined))
  return (
    <div ref={root} class="open-window" data-interactive="true" data-kind="rtc" data-size="full">
      <RtcPanel place="full" />
    </div>
  )
}
