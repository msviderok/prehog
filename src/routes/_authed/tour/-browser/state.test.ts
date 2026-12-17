import { describe, expect, it } from 'vite-plus/test'
import {
  activateTab,
  activeTab,
  closeTab,
  createInitialState,
  currentEntry,
  goBack,
  goForward,
  MAX_CLOSED_TABS,
  MAX_TABS,
  navigate,
  openTab,
  reopenClosedTab,
  reorderTab,
  sanitizeBrowserState,
  togglePinTab,
  saveScroll,
} from './state'
import type { PageRef } from './types'

const home: PageRef = { kind: 'home', siteId: 'yedynka' }
const post: PageRef = { kind: 'post', siteId: 'yedynka', slug: 'ukrainer' }
const other: PageRef = { kind: 'post', siteId: 'yedynka', slug: 'miss-world' }

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}

describe('browser history', () => {
  it('starts with one tab at home and cannot go back', () => {
    const state = createInitialState(home)
    expect(state.tabs).toEqual([{ id: 't1', entries: [{ ref: home, scrollTop: 0 }], index: 0 }])
    expect(state.activeId).toBe('t1')
    expect(goBack(state)).toBe(state)
  })

  it('navigates, goes back to home, and goes forward to the post', () => {
    const postState = navigate(createInitialState(home), post)
    expect(currentEntry(postState).ref).toEqual(post)
    const back = goBack(postState)
    expect(currentEntry(back).ref).toEqual(home)
    expect(currentEntry(goForward(back)).ref).toEqual(post)
    expect(goForward(postState)).toBe(postState)
  })

  it('truncates forward history when navigating from an earlier entry', () => {
    const state = navigate(goBack(navigate(createInitialState(home), post)), other)
    expect(activeTab(state).entries.map((entry) => entry.ref)).toEqual([home, other])
    expect(goForward(state)).toBe(state)
  })

  it('inserts a background tab immediately after the active tab', () => {
    const first = openTab(createInitialState(home), post, { foreground: false }).state
    const { state, opened } = openTab(first, other, { foreground: false })
    expect(state.tabs.map((tab) => tab.id)).toEqual(['t1', opened, 't2'])
    expect(state.activeId).toBe('t1')
  })

  it('inserts a foreground tab immediately after the active tab and activates it', () => {
    const first = openTab(createInitialState(home), post, { foreground: false }).state
    const { state, opened } = openTab(first, other, { foreground: true })
    expect(state.tabs.map((tab) => tab.id)).toEqual(['t1', opened, 't2'])
    expect(state.activeId).toBe(opened)
  })

  it('allows duplicate refs in different tabs', () => {
    const first = openTab(createInitialState(home), post, { foreground: true }).state
    const { state } = openTab(first, post, { foreground: true })
    expect(state.tabs.slice(1).map((tab) => tab.entries[0]?.ref)).toEqual([post, post])
    expect(new Set(state.tabs.map((tab) => tab.id)).size).toBe(3)
  })

  it('returns the identical state when the tab limit is reached', () => {
    let state = createInitialState(home)
    for (let i = 1; i < MAX_TABS; i++) state = openTab(state, post, { foreground: true }).state
    const attempt = openTab(state, other, { foreground: true })
    expect(attempt.opened).toBeNull()
    expect(attempt.state).toBe(state)
  })

  it('activates the right neighbor after a middle close, then the left after an end close', () => {
    const second = openTab(createInitialState(home), post, { foreground: true }).state
    const third = openTab(second, other, { foreground: false }).state
    const right = closeTab(third, 't2', home)
    expect(right.activeId).toBe('t3')
    expect(closeTab(right, 't3', home).activeId).toBe('t1')
  })

  it('keeps the active tab when closing an inactive tab', () => {
    const { state } = openTab(createInitialState(home), post, { foreground: false })
    expect(closeTab(state, 't2', home).activeId).toBe('t1')
  })

  it('creates a fresh home tab with a fresh id when the last tab closes', () => {
    const state = closeTab(navigate(createInitialState(home), post), 't1', home)
    expect(state.activeId).toBe('t2')
    expect(state.nextId).toBe(3)
    expect(currentEntry(state)).toEqual({ ref: home, scrollTop: 0 })
  })

  it('restores the saved scroll when returning to a history entry', () => {
    const state = navigate(saveScroll(createInitialState(home), 240), post)
    expect(currentEntry(state).scrollTop).toBe(0)
    expect(currentEntry(goBack(state)).scrollTop).toBe(240)
  })

  it('keeps history independent across tabs', () => {
    const second = openTab(createInitialState(home), home, { foreground: false }).state
    const firstPost = navigate(second, post)
    expect(activeTab(firstPost).entries).toHaveLength(2)
    const inactive = activateTab(firstPost, 't2')
    expect(activeTab(inactive).entries).toHaveLength(1)
    expect(currentEntry(inactive).ref).toEqual(home)
  })

  it('accepts deeply frozen inputs without mutating them', () => {
    const first = openTab(navigate(createInitialState(home), post), other, {
      foreground: false,
    }).state
    const state = freeze(first)
    const snapshot = structuredClone(state)
    expect(() => {
      navigate(state, home)
      openTab(state, post, { foreground: false })
      closeTab(state, 't1', home)
      activateTab(state, 't2')
      goBack(state)
      goForward(freeze(goBack(state)))
      saveScroll(state, 80)
      activeTab(state)
      currentEntry(state)
    }).not.toThrow()
    expect(state).toEqual(snapshot)
  })
})

describe('pinned and closed tabs', () => {
  it('keeps scroll and forward entries when navigating to the current reference', () => {
    const state = freeze(goBack(navigate(saveScroll(createInitialState(home), 90), post)))
    expect(navigate(state, { ...home })).toBe(state)
    expect(currentEntry(state).scrollTop).toBe(90)
    expect(currentEntry(goForward(state)).ref).toEqual(post)
  })

  it('pins and unpins at the partition boundary and opens after all pinned tabs', () => {
    let state = openTab(createInitialState(home), post, { foreground: false }).state
    state = togglePinTab(freeze(state), 't1')
    state = togglePinTab(freeze(state), 't2')
    state = openTab(freeze(state), other, { foreground: false }).state
    expect(state.tabs.map(({ id }) => id)).toEqual(['t1', 't2', 't3'])
    expect(state.activeId).toBe('t1')
    state = togglePinTab(freeze(state), 't1')
    expect(state.tabs.map(({ id }) => id)).toEqual(['t2', 't1', 't3'])
    expect(state.tabs[0]?.pinned).toBe(true)
    expect(state.tabs[1]).not.toHaveProperty('pinned')
    expect(togglePinTab(state, 'missing')).toBe(state)
  })

  it('clamps reorder destinations to each partition', () => {
    let state = createInitialState(home)
    for (let i = 0; i < 3; i++) state = openTab(state, post, { foreground: true }).state
    state = freeze(togglePinTab(togglePinTab(state, 't1'), 't2'))
    expect(reorderTab(state, 't1', 99).tabs.map(({ id }) => id)).toEqual(['t2', 't1', 't3', 't4'])
    expect(reorderTab(state, 't4', -9).tabs.map(({ id }) => id)).toEqual(['t1', 't2', 't4', 't3'])
    expect(reorderTab(state, 't3', 0)).toBe(state)
    expect(reorderTab(state, 'missing', 0)).toBe(state)
  })

  it('protects pinned tabs and can restore a force-closed last tab with all its history', () => {
    const original = freeze(togglePinTab(saveScroll(navigate(createInitialState(home), post), 86), 't1'))
    expect(closeTab(original, 't1', home)).toBe(original)
    expect(closeTab(original, 'missing', home)).toBe(original)
    const closed = freeze(closeTab(original, 't1', home, { force: true }))
    expect(closed.activeId).toBe('t2')
    expect(closed.closedTabs[0]?.originalIndex).toBe(0)
    expect(currentEntry(closed).ref).toEqual(home)
    const result = reopenClosedTab(closed)
    expect(result.reopened).toBe('t1')
    expect(result.state.nextId).toBe(3)
    expect(result.state.closedTabs).toEqual([])
    expect(activeTab(result.state)).toEqual({
      id: 't1',
      entries: activeTab(original).entries,
      index: 1,
    })
    expect(currentEntry(result.state).scrollTop).toBe(86)
  })

  it('reopens after pinned tabs and allocates a fresh ID on collision', () => {
    const state = togglePinTab(createInitialState(home), 't1')
    const withUnpinned = openTab(state, post, { foreground: true }).state
    const closed = closeTab(withUnpinned, 't2', home)
    expect(closed.activeId).toBe('t1')
    expect(closed.tabs).toHaveLength(1)
    const colliding = freeze({
      ...closed,
      closedTabs: [{ tab: activeTab(state), originalIndex: 0 }],
    })
    const reopened = reopenClosedTab(colliding)
    expect(reopened.reopened).toBe('t3')
    expect(reopened.state.nextId).toBe(4)
    expect(reopened.state.tabs.map(({ id }) => id)).toEqual(['t1', 't3'])
    expect(activeTab(reopened.state)).not.toHaveProperty('pinned')
  })

  it('limits the closed history and preserves it when reopening is unavailable', () => {
    const initial = createInitialState(home)
    expect(reopenClosedTab(initial).state).toBe(initial)
    let state = initial
    for (let i = 0; i <= MAX_CLOSED_TABS; i++) state = closeTab(state, state.activeId, home)
    expect(state.closedTabs.map(({ tab }) => tab.id)).toEqual(
      Array.from({ length: MAX_CLOSED_TABS }, (_, i) => `t${MAX_CLOSED_TABS + 1 - i}`),
    )
    while (state.tabs.length < MAX_TABS) state = openTab(state, post, { foreground: true }).state
    const result = reopenClosedTab(freeze(state))
    expect(result.reopened).toBeNull()
    expect(result.state).toBe(state)
  })
})

describe('saved browser sessions', () => {
  it.each([null, 42, { tabs: {} }, { tabs: [] }, { tabs: [{ id: 't3', entries: [{ ref: {} }] }] }])(
    'falls back to home for unusable input %j',
    (raw) => expect(sanitizeBrowserState(raw, home)).toEqual(createInitialState(home)),
  )

  it('repairs legacy order, scroll, indexes, active ID and next ID', () => {
    const raw = freeze({
      tabs: [
        { id: 't20', pinned: false, index: -5, entries: [{ ref: home, scrollTop: NaN }] },
        {
          id: 't2',
          pinned: true,
          index: 32,
          entries: [{ ref: home }, { ref: post, scrollTop: 4 }],
        },
        { id: 't3', entries: [] },
      ],
      activeId: 't3',
      nextId: 'invalid',
    })
    expect(sanitizeBrowserState(raw, home)).toEqual({
      tabs: [
        {
          id: 't2',
          pinned: true,
          index: 1,
          entries: [
            { ref: home, scrollTop: 0 },
            { ref: post, scrollTop: 4 },
          ],
        },
        { id: 't20', index: 0, entries: [{ ref: home, scrollTop: 0 }] },
      ],
      activeId: 't2',
      nextId: 21,
      closedTabs: [],
    })
  })

  it('retains valid closed entries in order and accounts for their IDs', () => {
    const state = createInitialState(home)
    const tab = { ...activeTab(state), id: 't40', pinned: true }
    const entries = Array.from({ length: MAX_CLOSED_TABS + 1 }, (_, originalIndex) => ({
      tab,
      originalIndex,
    }))
    const result = sanitizeBrowserState(freeze({ ...state, closedTabs: [{ tab: null }, ...entries] }), home)
    expect(result.closedTabs).toEqual(
      entries.slice(0, MAX_CLOSED_TABS).map(({ originalIndex }) => ({
        tab: { ...activeTab(state), id: 't40' },
        originalIndex,
      })),
    )
    expect(result.nextId).toBe(41)
    expect(sanitizeBrowserState({ ...state, closedTabs: 'invalid' }, home).closedTabs).toEqual([])
  })
})
