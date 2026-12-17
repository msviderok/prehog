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
      togglePinTab(state, 't1')
      reorderTab(state, 't2', 0)
      const closed = freeze(closeTab(state, 't1', home))
      reopenClosedTab(closed)
      sanitizeBrowserState(state, home)
    }).not.toThrow()
    expect(state).toEqual(snapshot)
  })

  it('initializes closedTabs as empty array and omits pinned on new tabs', () => {
    const state = createInitialState(home)
    expect(state.closedTabs).toEqual([])
    expect('pinned' in state.tabs[0]!).toBe(false)
  })

  it('does not push duplicate history entry when navigating to the same PageRef', () => {
    const visited = goBack(navigate(saveScroll(createInitialState(home), 150), post))
    const same = navigate(visited, { kind: 'home', siteId: 'yedynka' })
    expect(same).toBe(visited)
    expect(currentEntry(same).scrollTop).toBe(150)
    expect(activeTab(same).entries).toHaveLength(2)
  })

  it('pins and unpins tabs while preserving the pinned-left invariant', () => {
    const s2 = openTab(createInitialState(home), post, { foreground: true }).state
    const s3 = openTab(s2, other, { foreground: false }).state
    expect(togglePinTab(s3, 'unknown')).toBe(s3)

    // Pin t3 -> moves to index 0
    const p1 = togglePinTab(s3, 't3')
    expect(p1.tabs.map((t) => [t.id, !!t.pinned])).toEqual([
      ['t3', true],
      ['t1', false],
      ['t2', false],
    ])

    // Pin t2 -> moves to end of pinned group (index 1)
    const p2 = togglePinTab(p1, 't2')
    expect(p2.tabs.map((t) => [t.id, !!t.pinned])).toEqual([
      ['t3', true],
      ['t2', true],
      ['t1', false],
    ])

    // Unpin t3 -> removes pinned property and moves to start of unpinned group (index 1)
    const u1 = togglePinTab(p2, 't3')
    expect(u1.tabs.map((t) => [t.id, !!t.pinned])).toEqual([
      ['t2', true],
      ['t3', false],
      ['t1', false],
    ])
    expect('pinned' in u1.tabs[1]!).toBe(false)
  })

  it('inserts new tab at start of unpinned group when active tab is pinned', () => {
    const s2 = openTab(createInitialState(home), post, { foreground: false }).state
    const s3 = openTab(s2, other, { foreground: false }).state
    const pinned = togglePinTab(togglePinTab(s3, 't1'), 't2')
    // Tabs: [t1(p), t2(p), t3], active is t1 (pinned)
    const { state, opened } = openTab(pinned, post, { foreground: false })
    expect(state.tabs.map((t) => t.id)).toEqual(['t1', 't2', opened, 't3'])
    expect('pinned' in state.tabs[2]!).toBe(false)
  })

  it('refuses to close pinned tabs unless force is true, and records closedTabs LIFO', () => {
    const s2 = openTab(createInitialState(home), post, { foreground: true }).state
    const pinned = togglePinTab(s2, 't1')
    expect(closeTab(pinned, 't1', home)).toBe(pinned)

    // Closing last unpinned tab while pinned tab remains activates rightmost pinned tab
    const afterUnpinnedClose = closeTab(pinned, 't2', home)
    expect(afterUnpinnedClose.tabs.map((t) => t.id)).toEqual(['t1'])
    expect(afterUnpinnedClose.activeId).toBe('t1')
    expect(afterUnpinnedClose.closedTabs).toHaveLength(1)
    expect(afterUnpinnedClose.closedTabs[0]).toEqual({
      tab: { id: 't2', entries: [{ ref: post, scrollTop: 0 }], index: 0 },
      originalIndex: 1,
    })

    // Force-closing sole pinned tab spawns fresh home tab and keeps closedTabs
    const afterForce = closeTab(afterUnpinnedClose, 't1', home, { force: true })
    expect(afterForce.tabs).toHaveLength(1)
    expect(afterForce.activeId).toBe('t3')
    expect(afterForce.nextId).toBe(4)
    expect(afterForce.closedTabs.map((c) => c.tab.id)).toEqual(['t1', 't2'])
    expect('pinned' in afterForce.closedTabs[0]!.tab).toBe(false)
  })

  it('caps closedTabs at MAX_CLOSED_TABS', () => {
    let state = createInitialState(home)
    for (let i = 0; i < MAX_CLOSED_TABS + 3; i++) {
      state = openTab(state, post, { foreground: true }).state
      state = closeTab(state, state.activeId, home)
    }
    expect(state.closedTabs).toHaveLength(MAX_CLOSED_TABS)
  })

  it('reopens closed tabs LIFO, preserves history/scroll, clamps index past pinned, and handles ID collisions', () => {
    const initial = createInitialState(home)
    expect(reopenClosedTab(initial)).toEqual({ state: initial, reopened: null })

    const nav = saveScroll(navigate(openTab(initial, post, { foreground: true }).state, other), 320)
    const closed = closeTab(nav, 't2', home)
    const pinned = togglePinTab(closed, 't1')
    // Pinning t1 means pinnedCount=1; originalIndex of t2 was 1, clamped into [1, 1]
    const { state: reopenedState, reopened } = reopenClosedTab(pinned)
    expect(reopened).toBe('t2')
    expect(reopenedState.activeId).toBe('t2')
    expect(reopenedState.closedTabs).toHaveLength(0)
    expect(reopenedState.tabs.map((t) => t.id)).toEqual(['t1', 't2'])
    expect(currentEntry(reopenedState)).toEqual({ ref: other, scrollTop: 320 })
    expect('pinned' in reopenedState.tabs[1]!).toBe(false)

    // When originalIndex < pinnedCount, clamp to pinnedCount
    const withTwoPinned = togglePinTab(
      togglePinTab(openTab(openTab(createInitialState(home), post, { foreground: false }).state, other, { foreground: false }).state, 't2'),
      't3',
    )
    // Tabs: [t2(p), t3(p), t1]; close t1 (index 2), reopen with originalIndex 0 injected
    const syntheticClosed = {
      ...closeTab(withTwoPinned, 't1', home),
      closedTabs: [{ tab: { id: 't1', entries: [{ ref: home, scrollTop: 0 }], index: 0 }, originalIndex: 0 }],
    }
    const clamped = reopenClosedTab(syntheticClosed)
    expect(clamped.state.tabs.map((t) => t.id)).toEqual(['t2', 't3', 't1'])

    // ID collision assigns fresh t<nextId> and increments nextId
    const collision = {
      ...createInitialState(home),
      closedTabs: [{ tab: { id: 't1', entries: [{ ref: post, scrollTop: 10 }], index: 0 }, originalIndex: 1 }],
    }
    const resolved = reopenClosedTab(collision)
    expect(resolved.reopened).toBe('t2')
    expect(resolved.state.nextId).toBe(3)
    expect(resolved.state.tabs.map((t) => t.id)).toEqual(['t1', 't2'])

    // At MAX_TABS, reopenClosedTab returns state unchanged
    let full = closed
    while (full.tabs.length < MAX_TABS) full = openTab(full, post, { foreground: false }).state
    const atLimit = reopenClosedTab(full)
    expect(atLimit.reopened).toBeNull()
    expect(atLimit.state).toBe(full)
  })

  it('reorders tabs only within their pinned/unpinned partition', () => {
    const s2 = openTab(createInitialState(home), post, { foreground: false }).state
    const s3 = openTab(s2, other, { foreground: false }).state
    const s4 = openTab(s3, home, { foreground: false }).state
    const pinned = togglePinTab(togglePinTab(s4, 't1'), 't2')
    // [t1(p), t2(p), t4, t3]
    expect(reorderTab(pinned, 'unknown', 0)).toBe(pinned)
    expect(reorderTab(pinned, 't1', 0)).toBe(pinned)

    // Pinned tab clamped to [0, 1]
    const r1 = reorderTab(pinned, 't1', 99)
    expect(r1.tabs.map((t) => t.id)).toEqual(['t2', 't1', 't4', 't3'])

    // Unpinned tab clamped to [2, 3]
    const r2 = reorderTab(r1, 't3', 0)
    expect(r2.tabs.map((t) => t.id)).toEqual(['t2', 't1', 't3', 't4'])
  })

  it('sanitizes legacy and corrupted browser states safely', () => {
    expect(sanitizeBrowserState(null, home)).toEqual(createInitialState(home))
    expect(sanitizeBrowserState({ tabs: [] }, home)).toEqual(createInitialState(home))
    expect(sanitizeBrowserState({ tabs: [{ id: 't1', entries: [] }] }, home)).toEqual(createInitialState(home))

    const repaired = sanitizeBrowserState(
      {
        tabs: [
          { id: 't2', entries: [{ ref: post, scrollTop: 'bad' }], index: 99, pinned: false },
          { id: 't5', entries: [{ ref: home, scrollTop: 40 }], index: -3, pinned: true },
          { id: 'bad', entries: [{ ref: null }] },
        ],
        activeId: 'missing',
        nextId: 1,
        closedTabs: [
          { tab: { id: 't9', entries: [{ ref: other, scrollTop: 12 }], index: 5, pinned: true }, originalIndex: 2 },
          { tab: { id: '', entries: [] }, originalIndex: 0 },
        ],
      },
      home,
    )

    expect(repaired.tabs).toEqual([
      { id: 't5', entries: [{ ref: home, scrollTop: 40 }], index: 0, pinned: true },
      { id: 't2', entries: [{ ref: post, scrollTop: 0 }], index: 0 },
    ])
    expect('pinned' in repaired.tabs[1]!).toBe(false)
    expect(repaired.activeId).toBe('t5')
    expect(repaired.nextId).toBe(10)
    expect(repaired.closedTabs).toEqual([
      { tab: { id: 't9', entries: [{ ref: other, scrollTop: 12 }], index: 0 }, originalIndex: 2 },
    ])
    expect('pinned' in repaired.closedTabs[0]!.tab).toBe(false)
  })
})
