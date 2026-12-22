import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import type { ParentProps } from 'solid-js'
import { DeviceList, DeviceMenu } from './DeviceMenu'

/** A button with the choice of camera attached to it. */
export function VideoButton(props: ParentProps) {
  const { rtc } = useGlobalState()
  return (
    <div class="split" role="group">
      {props.children}
      <DeviceMenu
        label="Choose camera"
        disabled={rtc.videoPermissions() === 'denied'}
        onOpen={rtc.checkVideoPermissions}
      >
        <DeviceList
          label="Camera"
          kind="videoinput"
          value={rtc.selectedVideoInputValue()}
          devices={rtc.devices.latest?.dropdown.videoinput}
        />
      </DeviceMenu>
    </div>
  )
}
