import { framing } from '@/routes/_authed/-components/framing/framing'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import {
  Maximize2Icon,
  MicIcon,
  MicOffIcon,
  PhoneIcon,
  PhoneIncomingIcon,
  PhoneOffIcon,
  PictureInPicture2Icon,
  SmartphoneIcon,
  VideoIcon,
  VideoOffIcon,
  XIcon,
} from 'lucide-solid'
import { Match, Show, Switch, type JSX } from 'solid-js'
import { phone, type CallPlace } from '../phone/phone'
import { AudioButton } from './AudioButton'
import { useCall } from './useCall'
import { VideoButton } from './VideoButton'

/** The buttons below the picture. The phone has room for icons, a window and the whole screen for words. */
export function CallControls(props: { place: CallPlace }) {
  const call = useCall()
  const { rtc } = useGlobalState()
  const onPhone = () => props.place === 'phone'
  /** The whole screen is a phone. There is nowhere else to put the call, but room to choose a microphone. */
  const tall = () => framing.layout()?.frame === 'deck'
  const menus = () => !onPhone() || tall()

  return (
    <footer class="controls" data-asking={call.isIncoming() || call.isPreparing() ? '' : undefined}>
      <Switch>
        <Match when={call.isPreparing()}>
          <Button key="end" class="coral" onClick={call.cancel} label="Cancel" icon={<XIcon aria-hidden="true" />} />
          <Button
            key="answer"
            class="gold"
            disabled={rtc.audioPermissions() === 'denied' || call.busy()}
            onClick={() => void call.start()}
            label="Start call"
            icon={<PhoneIcon aria-hidden="true" />}
          />
        </Match>

        <Match when={call.isIncoming()}>
          <Button
            key="end"
            class="coral"
            onClick={() => void call.decline()}
            label="Decline"
            icon={<PhoneOffIcon aria-hidden="true" />}
          />
          <Button
            key="answer"
            class="gold"
            disabled={call.busy()}
            onClick={() => void call.accept()}
            label="Accept"
            icon={<PhoneIncomingIcon aria-hidden="true" />}
          />
        </Match>

        <Match when={call.there()}>
          <Split when={menus()} with={AudioButton}>
            {/* It goes on by itself once they pick up. There is nothing to mute before that. */}
            <button
              type="button"
              class="ink-button"
              data-key="microphone"
              aria-label="Microphone"
              title={
                !call.isLive() ? 'Your microphone turns on when they pick up' : call.microphone() ? 'Mute' : 'Unmute'
              }
              aria-pressed={call.microphone()}
              disabled={!call.isLive()}
              onClick={() => void call.toggleMicrophone()}
            >
              <Show when={call.microphone()} fallback={<MicOffIcon aria-hidden="true" />}>
                <MicIcon aria-hidden="true" />
              </Show>
            </button>
          </Split>
          <Split when={menus()} with={VideoButton}>
            <button
              type="button"
              class="ink-button"
              data-key="camera"
              aria-label="Camera"
              title={call.camera() ? 'Turn the camera off' : 'Turn the camera on'}
              aria-pressed={call.camera()}
              onClick={call.toggleCamera}
            >
              <Show when={call.camera()} fallback={<VideoOffIcon aria-hidden="true" />}>
                <VideoIcon aria-hidden="true" />
              </Show>
            </button>
          </Split>
          <Show
            when={onPhone()}
            fallback={
              <Button
                key="to-phone"
                icon={<SmartphoneIcon aria-hidden="true" />}
                title="Back to the phone"
                onClick={() => moveCall('phone')}
              />
            }
          >
            <Show when={!tall()}>
              <Button
                key="to-window"
                icon={<PictureInPicture2Icon aria-hidden="true" />}
                title="Open in a classic window"
                onClick={() => moveCall('classic')}
              />
              <Button
                key="to-full"
                icon={<Maximize2Icon aria-hidden="true" />}
                title="Full screen"
                onClick={() => moveCall('full')}
              />
            </Show>
          </Show>
          <Button
            key="end"
            class="coral"
            onClick={() => void call.end()}
            title="End call"
            label={onPhone() ? undefined : 'End call'}
            icon={<PhoneOffIcon aria-hidden="true" />}
          />
        </Match>
      </Switch>
    </footer>
  )
}

/** Shows the call somewhere else. The picture and the sound go on, see `CallMedia`. */
export function moveCall(place: CallPlace) {
  phone.setCallPlace(place)
  if (place === 'phone') return void phone.open({ app: 'call' })
  // Not the first thing to see when the phone comes out again.
  phone.drop('call')
  phone.close()
}

function Button(props: {
  key: string
  class?: string
  title?: string
  label?: string
  icon: JSX.Element
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      class={`ink-button ${props.class ?? ''}`}
      data-key={props.key}
      aria-label={props.label ? undefined : props.title}
      title={props.label ? undefined : props.title}
      disabled={props.disabled}
      onClick={() => props.onClick()}
    >
      {props.icon}
      <Show when={props.label}>
        <span class="label">{props.label}</span>
      </Show>
    </button>
  )
}

/** With the choice of devices next to it, or alone. */
function Split(props: { when: boolean; with: typeof AudioButton; children: JSX.Element }) {
  return (
    <Show when={props.when} fallback={props.children}>
      <props.with>{props.children}</props.with>
    </Show>
  )
}
