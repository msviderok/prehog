import { Show } from 'solid-js'
import { Portal } from 'solid-js/web'
import { Icon } from './Icon'
import { Omnibox } from './Omnibox'
import type { ActionTooltipController } from './ActionTooltip'
import { SettingsMenu } from './SettingsMenu'
import type { BrowserTab, PageRef } from './types'

export function Toolbar(props: {
  actionTooltip: ActionTooltipController
  tab: BrowserTab
  page: PageRef
  back: () => void
  forward: () => void
  reload: () => void
  /** Where the buttons go when they are not in here. Back is not one of them. */
  rail?: () => HTMLElement | undefined
  menu: boolean
  setMenu: (open: boolean) => void
  sidebar: boolean
  toggleSidebar: () => boolean
  dark: boolean
  toggleDark: () => void
  registerOmnibox: (focus: () => void, dismiss: () => boolean) => void
}) {
  const Forward = () => (
    <button
      type="button"
      class="hb-nb"
      aria-label="Forward"
      data-tip="Forward"
      disabled={props.tab.index === props.tab.entries.length - 1}
      onClick={props.forward}
    >
      <Icon name="fwd" />
    </button>
  )
  const Reload = () => (
    <button type="button" class="hb-nb hb-reload" aria-label="Reload" data-tip="Reload" onClick={props.reload}>
      <Icon name="reload" />
    </button>
  )
  const Settings = () => (
    <button
      type="button"
      class="hb-nb"
      aria-label="Settings"
      data-tip="Settings"
      aria-haspopup="dialog"
      aria-expanded={props.menu}
      onClick={() => props.setMenu(!props.menu)}
    >
      <Icon name="settings" />
    </button>
  )

  return (
    <div class="hb-toolbar">
      <Show when={!props.rail}>
        <button
          type="button"
          class="hb-nb"
          aria-label="Back"
          data-tip="Back"
          disabled={props.tab.index === 0}
          onClick={props.back}
        >
          <Icon name="back" />
        </button>
        <Forward />
        <Reload />
      </Show>
      <Omnibox page={props.page} register={props.registerOmnibox} />
      <Show when={!props.rail}>
        <Settings />
      </Show>
      <Show when={props.rail?.()}>
        {(rail) => (
          <Portal mount={rail()}>
            <Forward />
            <Reload />
            <button
              type="button"
              class="hb-nb"
              aria-label="Sidebar"
              data-tip="Sidebar"
              aria-pressed={props.sidebar}
              onClick={() => props.toggleSidebar()}
            >
              <Icon name="sidebar" />
            </button>
            <Settings />
          </Portal>
        )}
      </Show>
      <Show when={props.menu}>
        <SettingsMenu
          actionTooltip={props.actionTooltip}
          sidebar={props.sidebar}
          toggleSidebar={props.toggleSidebar}
          dark={props.dark}
          toggleDark={props.toggleDark}
        />
      </Show>
    </div>
  )
}
