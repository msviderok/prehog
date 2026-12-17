import { For, Show, type JSX } from 'solid-js'
import type { ShowActionTooltip } from './ActionTooltip'
import { Favicon } from './Favicon'
import { useBrowserActions } from './HogLink'
import { Icon } from './Icon'
import { titleOf } from './sites'
import { currentEntry, MAX_TABS } from './state'
import type { BrowserState, BrowserTab } from './types'

export interface BrowserStage {
  asset: string
  assetAlt: string
  title: string
  chapterLabel: string
  periodLabel: string
}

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
  compact: boolean
  stage: BrowserStage
  stageAssetStyle?: JSX.CSSProperties
  edge: boolean
  onCloseRequest: () => void
  onEdgeToggle: () => void
  showTip: ShowActionTooltip
}) {
  const browser = useBrowserActions()

  const tabIds = () => props.state.tabs.map((tab) => tab.id)
  const getTab = (id: string): BrowserTab => props.state.tabs.find((tab) => tab.id === id)!
  const pinned = (id: string) => !!getTab(id).pinned
  const active = (id: string) => props.state.activeId === id
  const page = () => currentEntry(props.state).ref
  const tabPage = (id: string) => {
    const tab = getTab(id)
    return tab.entries[tab.index]!.ref
  }
  const label = (id: string) => titleOf(tabPage(id), browser.sites)
  const close = (event: MouseEvent, id: string) => {
    event.stopPropagation()
    props.close(id)
  }
  const middleClose = (event: MouseEvent, id: string) => {
    if (event.button !== 1) return
    event.preventDefault()
    if (!pinned(id)) props.close(id)
  }

  return (
    <div class="hb-strip">
      <div class="hb-lights">
        <button
          type="button"
          class="hb-light hb-r"
          aria-label="Close browser"
          data-tip="Close browser"
          onClick={props.onCloseRequest}
        >
          ×
        </button>
        <button
          type="button"
          class="hb-light hb-y"
          aria-label="Minimize"
          data-tip="Minimize"
          disabled={props.edge}
          onClick={(event) => {
            const button = event.currentTarget
            button.classList.remove('hb-wobble')
            void button.offsetWidth
            button.classList.add('hb-wobble')
            props.showTip(button, 'Nice try', 1200)
          }}
        >
          <Show when={!props.edge}>–</Show>
        </button>
        <button
          type="button"
          class="hb-light hb-g"
          aria-label="Full screen"
          aria-pressed={props.edge}
          data-tip={props.edge ? 'Exit full screen' : 'Full screen'}
          onClick={props.onEdgeToggle}
        >
          <svg class="hb-fs" viewBox="0 0 12 12" aria-hidden="true">
            <path d={props.edge ? 'M5 5H1L5 1Z M7 7H11L7 11Z' : 'M2 2H7L2 7Z M10 10H5L10 5Z'} />
          </svg>
        </button>
      </div>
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
                'hb-pinned': pinned(id),
                'hb-enter': !!props.entering[id],
                'hb-bg': props.entering[id] === 'background',
              }}
              role="tab"
              data-tip={label(id)}
              aria-label={pinned(id) ? `${label(id)} (pinned)` : label(id)}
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
                when={pinned(id)}
                fallback={
                  <button
                    type="button"
                    class="hb-x"
                    aria-label="Close tab"
                    data-tip="Close tab"
                    onClick={(event) => close(event, id)}
                  >
                    ×
                  </button>
                }
              >
                <span class="hb-pin">
                  <Icon name="pin" />
                </span>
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
        aria-label="Show all tabs"
        aria-haspopup="menu"
        aria-expanded={props.menu}
        onClick={() => props.setMenu(!props.menu)}
      >
        <span class="hb-tabpill-page">
          <Favicon {...{ ref: page() }} />
          <span class="hb-t">{titleOf(page(), browser.sites)}</span>
        </span>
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
                  aria-label={`${pinned(id) ? 'Unpin' : 'Pin'} tab: ${label(id)}`}
                  data-tip={pinned(id) ? 'Unpin tab' : 'Pin tab'}
                  onClick={(event) => {
                    event.stopPropagation()
                    props.togglePin(id)
                  }}
                >
                  <Icon name={pinned(id) ? 'unpin' : 'pin'} />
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
            <button
              type="button"
              class="hb-row"
              role="menuitem"
              disabled={props.state.tabs.length >= MAX_TABS}
              onClick={props.reopenClosed}
            >
              Reopen closed tab
            </button>
          </Show>
          <div class="hb-row" role="menuitem" onClick={props.add}>
            + New tab
          </div>
        </div>
      </Show>
      <Show when={props.compact}>
        <StageChip stage={props.stage} assetStyle={props.stageAssetStyle} showTip={props.showTip} />
      </Show>
    </div>
  )
}

function StageChip(props: { stage: BrowserStage; assetStyle?: JSX.CSSProperties; showTip: ShowActionTooltip }) {
  const text = () => `${props.stage.title} · ${props.stage.periodLabel}`

  return (
    <div class="hb-stagechip">
      <button
        type="button"
        class="hb-stagebtn"
        aria-label={`${props.stage.title}, ${props.stage.periodLabel}`}
        data-tip={text()}
        style={props.assetStyle}
        onClick={(event) => props.showTip(event.currentTarget, text(), 1600)}
      >
        <img src={props.stage.asset} alt="" />
      </button>
    </div>
  )
}
