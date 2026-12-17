import { describe, expect, it } from 'vite-plus/test'
import {
  activateTab,
  activeTab,
  closeTab,
  createInitialState,
  currentEntry,
  goBack,
  goForward,
  MAX_TABS,
  MAX_CLOSED_TABS,
  togglePinTab,
  reorderTab,
  reopenClosedTab,
  sanitizeBrowserState,
  navigate,
  openTab,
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

describe('tab partitions and recovery', () => {
  const initial = freeze(createInitialState(home))
  const add = (state: typeof initial) => openTab(state, post, { foreground: true }).state
  const ids = (state: typeof initial) => state.tabs.map((tab) => tab.id)
  const pinned = freeze(togglePinTab(togglePinTab(add(add(initial)), 't2'), 't3'))
  it('retains scroll and forward history on repeated navigation', () => {
    const state = freeze(goBack(navigate(saveScroll(initial, 42), post)))
    expect(navigate(state, { ...home })).toBe(state)
    expect(currentEntry(state).scrollTop).toBe(42)
    expect(currentEntry(goForward(state)).ref).toEqual(post)
  })
  it('pins in order and opens after all pins', () => {
    expect(ids(pinned)).toEqual(['t2', 't3', 't1'])
    const state = openTab(activateTab(pinned, 't2'), other, { foreground: false }).state
    expect(ids(state)).toEqual(['t2', 't3', 't4', 't1'])
    expect(state.activeId).toBe('t2')
    const unpinned = togglePinTab(pinned, 't2')
    expect(ids(unpinned)).toEqual(['t3', 't2', 't1'])
    expect(unpinned.tabs[1]).not.toHaveProperty('pinned')
    expect(togglePinTab(pinned, 'missing')).toBe(pinned)
  })
  it('clamps moves within both partitions', () => {
    const state = freeze(add(pinned))
    expect(ids(reorderTab(state, 't2', 99))).toEqual(['t3', 't2', 't4', 't1'])
    expect(ids(reorderTab(state, 't1', -2))).toEqual(['t2', 't3', 't1', 't4'])
    expect(reorderTab(state, 't4', 0)).toBe(state)
    expect(reorderTab(state, 'missing', 1)).toBe(state)
  })
  it('protects pins and restores forced closures after remaining pins', () => {
    expect(closeTab(pinned, 't2', home)).toBe(pinned)
    expect(closeTab(pinned, 'missing', home)).toBe(pinned)
    const closed = freeze(closeTab(pinned, 't2', home, { force: true }))
    const result = reopenClosedTab(closed)
    expect(ids(result.state)).toEqual(['t3', 't2', 't1'])
    expect(result.reopened).toBe('t2')
    expect(activeTab(result.state)).not.toHaveProperty('pinned')
    expect(result.state.nextId).toBe(pinned.nextId)
    expect(closeTab(activateTab(pinned, 't1'), 't1', home).activeId).toBe('t3')
  })
  it('keeps a bounded stack across last-tab resets', () => {
    let state = initial
    for (let i = 0; i < 12; i++) state = closeTab(state, state.activeId, home)
    expect(state.closedTabs).toHaveLength(MAX_CLOSED_TABS)
    expect(state.activeId).toBe('t13')
    const first = reopenClosedTab(state)
    expect(first.reopened).toBe('t12')
    expect(reopenClosedTab(first.state).reopened).toBe('t11')
  })
  it('preserves full history and resolves collisions', () => {
    const original = goBack(navigate(saveScroll(initial, 65), post))
    const closed = closeTab(togglePinTab(original, 't1'), 't1', home, { force: true })
    expect(activeTab(closed)).not.toHaveProperty('pinned')
    const result = reopenClosedTab(freeze({ ...original, closedTabs: closed.closedTabs }))
    expect(result.reopened).toBe('t2')
    expect(result.state.nextId).toBe(3)
    expect(activeTab(result.state)).toEqual({ ...activeTab(original), id: 't2' })
    expect(reopenClosedTab(initial).state).toBe(initial)
    let full = closed
    while (full.tabs.length < MAX_TABS) full = add(full)
    expect(reopenClosedTab(full).state).toBe(full)
    expect(reopenClosedTab(full).reopened).toBeNull()
  })
  it('repairs legacy and malformed sessions without modifying them', () => {
    const tab = { id: 't7', index: 50, entries: [{ ref: home }], pinned: false }
    for (const raw of [
      null,
      {},
      { tabs: 1 },
      { tabs: [] },
      { tabs: [null, { ...tab, entries: [] }, { ...tab, entries: [{ ref: {} }] }] },
    ])
      expect(sanitizeBrowserState(raw, home)).toEqual(initial)
    expect(sanitizeBrowserState({ tabs: initial.tabs }, home)).toEqual(initial)
    const raw = freeze({
      tabs: [tab, ...pinned.tabs],
      activeId: 'gone',
      nextId: -1,
      closedTabs: [null, ...Array.from({ length: 12 }, () => ({ tab: { ...tab, id: 't45' }, originalIndex: 0 }))],
    })
    const state = sanitizeBrowserState(raw, home)
    expect(ids(state)).toEqual(['t2', 't3', 't7', 't1'])
    expect(state.activeId).toBe('t2')
    expect(state.tabs[2]).toEqual({ ...initial.tabs[0], id: 't7' })
    expect(state.closedTabs).toHaveLength(MAX_CLOSED_TABS)
    expect(state.nextId).toBe(46)
    expect(sanitizeBrowserState(state, home)).toEqual(state)
  })
})
