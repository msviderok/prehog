import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { api } from '@/convex/api'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { useQuery } from 'convex-solidjs'
import { ChevronUpIcon, LoaderCircleIcon } from 'lucide-solid'
import { For, Show, type ParentProps } from 'solid-js'

/** The narrow half of a split button in a call. It opens upwards, over the picture. */
export function DeviceMenu(props: ParentProps<{ label: string; disabled: boolean; onOpen: () => Promise<void> }>) {
  const { rtc } = useGlobalState()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={props.disabled}
        onClick={() => void props.onOpen()}
        render={(p) => <button {...p} type="button" class="ink-button caret" aria-label={props.label} />}
      >
        <Show when={rtc.devices.loading} fallback={<ChevronUpIcon aria-hidden="true" />}>
          <LoaderCircleIcon aria-hidden="true" class="animate-spin" />
        </Show>
      </DropdownMenuTrigger>
      <DropdownMenuContent surface="paper" class="device-menu" side="top" align="start" sideOffset={10}>
        {props.children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeviceList(props: {
  label: string
  kind: MediaDeviceKind
  value: string
  devices: MediaDeviceInfo[] | undefined
}) {
  const { rtc } = useGlobalState()
  const { data: callStatus } = useQuery(api.activeCall.status, {})
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{props.label}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={props.value}
        onValueChange={async (value) => {
          if (callStatus() == null) return
          if (callStatus() === 'in-progress') await rtc.setDevice(props.kind, value)
          else await rtc.updateSelectedDeviceValue(props.kind, value)
        }}
      >
        <For each={props.devices} fallback={<p class="none">Nothing found</p>}>
          {(device) => (
            <DropdownMenuRadioItem value={device.deviceId}>
              <span class="truncate">{device.label || 'Unnamed device'}</span>
            </DropdownMenuRadioItem>
          )}
        </For>
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  )
}
