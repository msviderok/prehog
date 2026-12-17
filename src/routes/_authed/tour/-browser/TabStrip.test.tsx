import { renderToString } from 'solid-js/web'
import { expect, it, vi } from 'vite-plus/test'
import { closeTab, createInitialState, MAX_TABS, openTab, togglePinTab } from './state'
import { TabStrip } from './TabStrip'
import type { BrowserState, PageRef } from './types'

vi.mock('./HogLink', () => ({
  useBrowserActions: () => ({ sites: [], stageAsset: '/stage.png' }),
}))

const page: PageRef = { kind: 'new-tab' }

function renderTabs(state: BrowserState) {
  const noop = () => {}
  return renderToString(() => (
    <TabStrip
      state={state}
      entering={{}}
      clearEnter={noop}
      activate={noop}
      close={noop}
      togglePin={noop}
      reopenClosed={noop}
      add={noop}
      menu
      setMenu={noop}
      compact={false}
      stage={{ asset: '/stage.png', assetAlt: '', title: '', chapterLabel: '', periodLabel: '' }}
      edge={false}
      onCloseRequest={noop}
      onEdgeToggle={noop}
      showTip={noop}
    />
  ))
}

it('marks pinned tabs, exposes both pin actions, and shows close buttons only for unpinned tabs', () => {
  const pinned = togglePinTab(createInitialState(page), 't1')
  const state = openTab(pinned, page, { foreground: false }).state
  const html = renderTabs(state)
  expect(html).toContain('hb-pinned')
  expect(html).toContain('aria-label="New tab (pinned)"')
  expect(html).toContain('aria-label="Unpin tab: New tab"')
  expect(html).toContain('aria-label="Pin tab: New tab"')
  expect(html.match(/aria-label="Close tab"/g)).toHaveLength(2)
  expect(html).not.toContain('Reopen closed tab')
})

it('shows Reopen closed tab when there is history and disables it at the tab limit', () => {
  let state = closeTab(createInitialState(page), 't1', page)
  expect(renderTabs(state)).toMatch(/<button[^>]*role="menuitem"[^>]*>Reopen closed tab<\/button>/)
  while (state.tabs.length < MAX_TABS) state = openTab(state, page, { foreground: false }).state
  expect(renderTabs(state)).toMatch(/<button[^>]*disabled[^>]*>Reopen closed tab<\/button>/)
})
