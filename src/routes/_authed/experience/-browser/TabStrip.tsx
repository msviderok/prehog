import { For, Show } from 'solid-js'
import { Favicon } from './Favicon'
import { useBrowserActions } from './HogLink'
import { Icon } from './Icon'
import { titleOf } from './sites'
import { currentEntry } from './state'
import type { BrowserState, BrowserTab } from './types'

export function TabStrip(props: {
  state: BrowserState
  entering: Record<string, 'foreground' | 'background'>
  clearEnter: (id: string) => void
  activate: (id: string) => void
  close: (id: string) => void
  togglePin: (id: string) => void
  reopenClosed: () => void
  add: () => void
  menu: boolean
  setMenu: (open: boolean) => void
}) {
  const browser = useBrowserActions()

  const tabIds = () => props.state.tabs.map((tab) => tab.id)
  const getTab = (id: string): BrowserTab => props.state.tabs.find((tab) => tab.id === id)!
  const active = (id: string) => props.state.activeId === id
  const page = () => currentEntry(props.state).ref
  const tabPage = (id: string) => {
    const tab = getTab(id)
    return tab.entries[tab.index]!.ref
  }
  const label = (id: string) => titleOf(tabPage(id), browser.sites)
  const pinned = (id: string) => !!getTab(id).pinned
  const close = (event: MouseEvent, id: string) => {
    event.stopPropagation()
    props.close(id)
  }
  const middleClose = (event: MouseEvent, id: string) => {
    if (event.button !== 1) return
    event.preventDefault()
    if (pinned(id)) return
    props.close(id)
  }

  return (
    <div class="hb-strip">
      <div
        class="hb-tabs"
        role="tablist"
        aria-label="Open tabs"
        onAnimationEnd={(event) => {
          if (event.animationName === 'hb-shake' && event.target === event.currentTarget)
            event.currentTarget.classList.remove('hb-shake')
        }}
      >
        <For each={tabIds()}>
          {(id) => (
            <div
              class="hb-tab"
              classList={{
                'hb-active': active(id),
                'hb-enter': !!props.entering[id],
                'hb-bg': props.entering[id] === 'background',
                'hb-pinned': pinned(id),
              }}
              role="tab"
              data-tip={label(id)}
              aria-label={pinned(id) ? `${label(id)} (pinned)` : undefined}
              aria-selected={active(id)}
              tabIndex={active(id) ? 0 : -1}
              onClick={() => props.activate(id)}
              onAuxClick={(event) => middleClose(event, id)}
              onMouseDown={(event) => {
                if (event.button === 1) event.preventDefault()
              }}
              onAnimationEnd={(event) => {
                if (
                  props.entering[id] === 'foreground' &&
                  event.animationName === 'hb-tab-in' &&
                  event.target === event.currentTarget
                )
                  props.clearEnter(id)
                if (
                  props.entering[id] === 'background' &&
                  event.animationName === 'hb-fav-pop' &&
                  event.target instanceof Element &&
                  event.target.matches('.hb-fav')
                )
                  props.clearEnter(id)
              }}
            >
              <Favicon {...{ ref: tabPage(id) }} />
              <span class="hb-t">{label(id)}</span>
              <Show
                when={!pinned(id)}
                fallback={
                  <span class="hb-pin" aria-hidden="true">
                    <Icon name="pin" />
                  </span>
                }
              >
                <button
                  type="button"
                  class="hb-x"
                  aria-label="Close tab"
                  data-tip="Close tab"
                  onClick={(event) => close(event, id)}
                >
                  ×
                </button>
              </Show>
            </div>
          )}
        </For>
      </div>
      <button type="button" class="hb-newtab-btn" aria-label="New tab" data-tip="New tab" onClick={props.add}>
        +
      </button>
      <button
        type="button"
        class="hb-tabpill"
        data-tip="Show all tabs"
        aria-haspopup="menu"
        aria-expanded={props.menu}
        onClick={() => props.setMenu(!props.menu)}
      >
        <Favicon {...{ ref: page() }} />
        <span class="hb-t">{titleOf(page(), browser.sites)}</span>
        <span class="hb-n">{props.state.tabs.length}</span>
      </button>
      <Show when={props.menu}>
        <div class="hb-menu hb-tablist" role="menu">
          <For each={tabIds()}>
            {(id) => (
              <div
                class="hb-row"
                classList={{ 'hb-on': active(id) }}
                role="menuitem"
                onClick={() => {
                  props.activate(id)
                  props.setMenu(false)
                }}
                onAuxClick={(event) => middleClose(event, id)}
              >
                <Favicon {...{ ref: tabPage(id) }} />
                <span class="hb-t">{label(id)}</span>
                <button
                  type="button"
                  class="hb-nb"
                  aria-label={pinned(id) ? 'Unpin tab' : 'Pin tab'}
                  aria-pressed={pinned(id)}
                  onClick={(event) => {
                    event.stopPropagation()
                    props.togglePin(id)
                  }}
                >
                  <Icon name="pin" />
                </button>
                <Show when={!pinned(id)}>
                  <button type="button" class="hb-nb" aria-label="Close tab" onClick={(event) => close(event, id)}>
                    ×
                  </button>
                </Show>
              </div>
            )}
          </For>
          <Show when={props.state.closedTabs.length > 0}>
            <div class="hb-row" role="menuitem" onClick={props.reopenClosed}>
              Reopen closed tab
            </div>
          </Show>
          <div class="hb-row" role="menuitem" onClick={props.add}>
            + New tab
          </div>
        </div>
      </Show>
    </div>
  )
}
