import { DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { HAVE_AUDIO_OUTPUT_SELECTOR } from '@/lib/constants'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { Show, type ParentProps } from 'solid-js'
import { DeviceList, DeviceMenu } from './DeviceMenu'

/** A button with the choice of microphone and speaker attached to it. */
export function AudioButton(props: ParentProps) {
  const { rtc } = useGlobalState()
  return (
    <div class="split" role="group">
      {props.children}
      <DeviceMenu
        label="Choose microphone and speaker"
        disabled={rtc.audioPermissions() === 'denied'}
        onOpen={rtc.checkAudioPermissions}
      >
        <DeviceList
          label="Microphone"
          kind="audioinput"
          value={rtc.selectedAudioInputValue()}
          devices={rtc.devices.latest?.dropdown.audioinput}
        />
        <Show when={HAVE_AUDIO_OUTPUT_SELECTOR}>
          <DropdownMenuSeparator />
          <DeviceList
            label="Speaker"
            kind="audiooutput"
            value={rtc.selectedAudioOutputValue()}
            devices={rtc.devices.latest?.dropdown.audiooutput}
          />
        </Show>
      </DeviceMenu>
    </div>
  )
}
