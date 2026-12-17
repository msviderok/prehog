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
  saveScroll,
  togglePinTab,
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
    expect(state.closedTabs).toEqual([])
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

describe('pinned tabs', () => {
  function fourTabs() {
    let state = createInitialState(home)
    for (let i = 1; i < 4; i++) state = openTab(state, post, { foreground: true }).state
    return state
  }

  it('pins at the end of the pinned group and unpins at the start of the unpinned group', () => {
    const state = freeze(togglePinTab(fourTabs(), 't3'))
    const pinned = togglePinTab(state, 't2')
    expect(pinned.tabs.map((tab) => tab.id)).toEqual(['t3', 't2', 't1', 't4'])
    expect(pinned.tabs.map((tab) => tab.pinned)).toEqual([true, true, undefined, undefined])
    const unpinned = togglePinTab(freeze(pinned), 't3')
    expect(unpinned.tabs.map((tab) => tab.id)).toEqual(['t2', 't3', 't1', 't4'])
    expect(unpinned.tabs[1]).not.toHaveProperty('pinned')
    expect(unpinned.activeId).toBe('t4')
    expect(togglePinTab(unpinned, 'missing')).toBe(unpinned)
  })

  it.each([true, false])('opens to the right of every pinned tab (foreground %s)', (foreground) => {
    const pinned = togglePinTab(togglePinTab(fourTabs(), 't1'), 't2')
    const result = openTab(freeze(activateTab(pinned, 't1')), other, { foreground })
    expect(result.state.tabs.map((tab) => tab.id)).toEqual(['t1', 't2', 't5', 't3', 't4'])
    expect(result.state.activeId).toBe(foreground ? 't5' : 't1')
    expect(result.state.tabs[2]).not.toHaveProperty('pinned')
  })

  it('reorders within each partition and preserves the active tab', () => {
    const state = freeze(togglePinTab(togglePinTab(fourTabs(), 't1'), 't2'))
    const pinned = reorderTab(state, 't1', 50)
    expect(pinned.tabs.map((tab) => tab.id)).toEqual(['t2', 't1', 't3', 't4'])
    const unpinned = reorderTab(freeze(pinned), 't4', -50)
    expect(unpinned.tabs.map((tab) => tab.id)).toEqual(['t2', 't1', 't4', 't3'])
    expect(unpinned.activeId).toBe('t4')
    expect(reorderTab(unpinned, 't4', 0)).toBe(unpinned)
    expect(reorderTab(unpinned, 't1', 3)).toBe(unpinned)
    expect(reorderTab(unpinned, 'missing', 0)).toBe(unpinned)
  })
})

describe('closed tabs', () => {
  it('ignores unknown IDs and requires force to close a pinned tab', () => {
    const state = freeze(togglePinTab(createInitialState(home), 't1'))
    expect(closeTab(state, 'missing', home)).toBe(state)
    expect(closeTab(state, 't1', home)).toBe(state)
    const closed = closeTab(state, 't1', home, { force: true })
    expect(closed.tabs).toEqual([{ id: 't2', entries: [{ ref: home, scrollTop: 0 }], index: 0 }])
    expect(closed.closedTabs).toHaveLength(1)
    const restored = reopenClosedTab(freeze(closed))
    expect(restored.reopened).toBe('t1')
    expect(activeTab(restored.state)).not.toHaveProperty('pinned')
    expect(restored.state.nextId).toBe(3)
  })

  it('activates the rightmost pinned tab when the last unpinned tab closes', () => {
    const pinned = togglePinTab(createInitialState(home), 't1')
    const state = openTab(pinned, post, { foreground: true }).state
    const closed = closeTab(freeze(state), 't2', home)
    expect(closed.tabs).toEqual(pinned.tabs)
    expect(closed.activeId).toBe('t1')
    expect(closed.nextId).toBe(state.nextId)
  })

  it('caps closed history while restoring tabs in reverse close order', () => {
    let state = createInitialState(home)
    for (let i = 1; i <= MAX_CLOSED_TABS + 2; i++) state = closeTab(state, state.activeId, home)
    expect(state.closedTabs.map(({ tab }) => tab.id)).toEqual(
      Array.from({ length: MAX_CLOSED_TABS }, (_, index) => 't' + (MAX_CLOSED_TABS + 2 - index)),
    )
    const first = reopenClosedTab(freeze(state))
    const second = reopenClosedTab(freeze(first.state))
    expect(first.reopened).toBe('t12')
    expect(second.reopened).toBe('t11')
    expect(second.state.closedTabs).toHaveLength(MAX_CLOSED_TABS - 2)
  })

  it('restores full history and scroll to the original position', () => {
    let state = openTab(createInitialState(home), post, { foreground: true }).state
    state = saveScroll(goBack(navigate(state, other)), 215)
    state = openTab(state, home, { foreground: false }).state
    const closed = closeTab(freeze(state), 't2', home)
    expect(closed.closedTabs[0]?.originalIndex).toBe(1)
    const restored = reopenClosedTab(freeze(closed)).state
    expect(restored.tabs.map((tab) => tab.id)).toEqual(['t1', 't2', 't3'])
    expect(activeTab(restored)).toEqual(activeTab(state))
    expect(currentEntry(restored)).toEqual({ ref: post, scrollTop: 215 })
    expect(currentEntry(goForward(restored)).ref).toEqual(other)
  })

  it.each([
    [0, ['t1', 't3', 't2']],
    [99, ['t1', 't2', 't3']],
  ])('allocates a fresh ID on collision and clamps position %s', (originalIndex, expectedOrder) => {
    const pinned = togglePinTab(createInitialState(home), 't1')
    const open = openTab(pinned, other, { foreground: false }).state
    const state = freeze({ ...open, closedTabs: [{ tab: pinned.tabs[0]!, originalIndex }] })
    const result = reopenClosedTab(state)
    expect(result.reopened).toBe('t3')
    expect(result.state.tabs.map((tab) => tab.id)).toEqual(expectedOrder)
    expect(activeTab(result.state)).not.toHaveProperty('pinned')
    expect(result.state.nextId).toBe(4)
  })

  it('preserves state identity when history is empty or the strip is full', () => {
    const initial = createInitialState(home)
    const empty = reopenClosedTab(initial)
    expect(empty.reopened).toBeNull()
    expect(empty.state).toBe(initial)
    let state = closeTab(initial, 't1', home)
    while (state.tabs.length < MAX_TABS) state = openTab(state, home, { foreground: true }).state
    const full = reopenClosedTab(freeze(state))
    expect(full.reopened).toBeNull()
    expect(full.state).toBe(state)
  })
})

describe('saved browser sessions', () => {
  it('initializes unusable sessions or sessions without a valid tab', () => {
    for (const raw of [null, [], false, { tabs: {} }, { tabs: [] }, { tabs: [{ id: 't1', entries: [{ ref: {} }] }] }]) {
      expect(sanitizeBrowserState(freeze(raw), home)).toEqual(createInitialState(home))
    }
  })

  it('repairs legacy tabs and selects the first tab after stable partitioning', () => {
    const entries = [
      { ref: home, scrollTop: 'bad' },
      { ref: post, scrollTop: 60 },
    ]
    const raw = freeze({
      tabs: [
        { id: 'a', entries, index: -5, pinned: false },
        { id: 'b', entries, index: 8, pinned: true },
        { id: 'invalid', entries: [null] },
        { id: 'c', entries, index: NaN, pinned: true },
        { id: 'd', entries, pinned: 'yes' },
      ],
      activeId: 'missing',
      nextId: 2.5,
    })
    const state = sanitizeBrowserState(raw, home)
    expect(state.tabs.map((tab) => [tab.id, tab.index])).toEqual([
      ['b', 1],
      ['c', 0],
      ['a', 0],
      ['d', 0],
    ])
    expect(state.activeId).toBe('b')
    expect(state.nextId).toBe(5)
    expect(state.closedTabs).toEqual([])
    expect(state.tabs[2]).not.toHaveProperty('pinned')
    expect(state.tabs[3]).not.toHaveProperty('pinned')
    expect(activeTab(state).entries.map((entry) => entry.scrollTop)).toEqual([0, 60])
  })

  it('filters and caps closed history and accounts for both open and closed IDs', () => {
    const tab = { id: 't200', entries: [{ ref: home, scrollTop: 40 }], index: 0 }
    const closedTabs = [
      null,
      { tab, originalIndex: '0' },
      { tab: { ...tab, entries: [] }, originalIndex: 0 },
      ...Array.from({ length: 12 }, (_, i) => ({
        tab: { ...tab, id: 't' + (400 - i) },
        originalIndex: i,
      })),
    ]
    const raw = freeze({ tabs: [tab], closedTabs, activeId: tab.id, nextId: 'bad' })
    const state = sanitizeBrowserState(raw, home)
    expect(state.activeId).toBe('t200')
    expect(state.nextId).toBe(401)
    expect(state.closedTabs).toHaveLength(MAX_CLOSED_TABS)
    expect(state.closedTabs[0]?.tab.id).toBe('t400')
    expect(sanitizeBrowserState({ ...raw, closedTabs: {} }, home).nextId).toBe(201)
    expect(sanitizeBrowserState({ ...raw, nextId: 900 }, home).nextId).toBe(900)
  })
})

it('keeps state, scroll, and forward history when navigating to the current ref', () => {
  const state = freeze(saveScroll(goBack(navigate(createInitialState(home), post)), 200))
  expect(navigate(state, { ...home })).toBe(state)
  expect(currentEntry(state).scrollTop).toBe(200)
  expect(currentEntry(goForward(state)).ref).toEqual(post)
})
