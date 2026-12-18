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
    }).not.toThrow()
    expect(state).toEqual(snapshot)
  })
})

describe('pinned tabs, closed tab history, reorder, and sanitization', () => {
  it('initializes closedTabs as an empty array', () => {
    expect(createInitialState(home).closedTabs).toEqual([])
  })

  it('ignores navigating to the exact same ref and preserves scrollTop and forward history', () => {
    const withForward = goBack(navigate(saveScroll(createInitialState(home), 180), post))
    const same = navigate(withForward, { kind: 'home', siteId: 'yedynka' })
    expect(same).toBe(withForward)
    expect(currentEntry(same).scrollTop).toBe(180)
    expect(activeTab(same).entries).toHaveLength(2)
  })

  it('toggles pin state and preserves the pinned-left invariant', () => {
    let state = createInitialState(home)
    state = openTab(state, post, { foreground: true }).state
    state = openTab(state, other, { foreground: true }).state
    expect(togglePinTab(state, 'missing')).toBe(state)

    state = togglePinTab(state, 't3')
    expect(state.tabs.map((t) => t.id)).toEqual(['t3', 't1', 't2'])
    expect(state.tabs[0]!.pinned).toBe(true)

    state = togglePinTab(state, 't2')
    expect(state.tabs.map((t) => t.id)).toEqual(['t3', 't2', 't1'])

    state = togglePinTab(state, 't3')
    expect(state.tabs.map((t) => t.id)).toEqual(['t2', 't3', 't1'])
    expect('pinned' in state.tabs[1]!).toBe(false)
  })

  it('inserts new tabs at the start of the unpinned group when the active tab is pinned', () => {
    let state = createInitialState(home)
    state = openTab(state, post, { foreground: true }).state
    state = openTab(state, other, { foreground: true }).state
    state = togglePinTab(state, 't1')
    state = togglePinTab(state, 't2')
    state = activateTab(state, 't1')
    const { state: next, opened } = openTab(state, home, { foreground: true })
    expect(next.tabs.map((t) => t.id)).toEqual(['t1', 't2', opened, 't3'])
    expect('pinned' in next.tabs[2]!).toBe(false)
  })

  it('refuses closing pinned tabs without force and records closed tabs LIFO up to MAX_CLOSED_TABS', () => {
    let state = togglePinTab(createInitialState(home), 't1')
    expect(closeTab(state, 't1', home)).toBe(state)

    const forced = closeTab(state, 't1', home, { force: true })
    expect(forced.tabs).toHaveLength(1)
    expect(forced.activeId).toBe('t2')
    expect(forced.closedTabs).toHaveLength(1)
    expect('pinned' in forced.closedTabs[0]!.tab).toBe(false)

    let many = createInitialState(home)
    for (let i = 0; i < MAX_CLOSED_TABS + 2; i++) {
      many = openTab(many, post, { foreground: true }).state
      many = closeTab(many, many.activeId, home)
    }
    expect(many.closedTabs).toHaveLength(MAX_CLOSED_TABS)
  })

  it('reopens closed tabs unpinned with preserved history, id handling, and clamped index', () => {
    let state = createInitialState(home)
    expect(reopenClosedTab(state)).toEqual({ state, reopened: null })

    state = openTab(state, post, { foreground: true }).state
    state = saveScroll(navigate(state, other), 320)
    state = goBack(state)
    state = closeTab(state, 't2', home)
    state = togglePinTab(state, 't1')

    const { state: reopenedState, reopened } = reopenClosedTab(state)
    expect(reopened).toBe('t2')
    expect(reopenedState.activeId).toBe('t2')
    expect(reopenedState.tabs.map((t) => t.id)).toEqual(['t1', 't2'])
    expect('pinned' in reopenedState.tabs[1]!).toBe(false)
    expect(activeTab(reopenedState).entries).toHaveLength(2)
    expect(activeTab(reopenedState).index).toBe(0)
    expect(currentEntry(goForward(reopenedState)).scrollTop).toBe(320)

    // Reuses fresh id when original id is already taken in state.tabs
    const collided = reopenClosedTab({
      ...reopenedState,
      closedTabs: [{ tab: { id: 't1', entries: [{ ref: home, scrollTop: 0 }], index: 0 }, originalIndex: 0 }],
    })
    expect(collided.reopened).toBe(`t${reopenedState.nextId}`)
    expect(collided.state.nextId).toBe(reopenedState.nextId + 1)
    expect(collided.state.tabs.map((t) => t.id)).toEqual(['t1', `t${reopenedState.nextId}`, 't2'])
  })

  it('reorders tabs strictly within their pinned or unpinned partition', () => {
    let state = createInitialState(home)
    state = openTab(state, post, { foreground: false }).state
    state = openTab(state, other, { foreground: false }).state
    state = togglePinTab(state, 't1')
    state = togglePinTab(state, 't2')
    // Order: [t1*, t2*, t3]
    expect(reorderTab(state, 'missing', 0)).toBe(state)
    expect(reorderTab(state, 't1', 0)).toBe(state)
    expect(reorderTab(state, 't1', 2).tabs.map((t) => t.id)).toEqual(['t2', 't1', 't3'])
    expect(reorderTab(state, 't3', 0)).toBe(state)
  })

  it('sanitizes legacy or corrupted browser state safely', () => {
    expect(sanitizeBrowserState(null, home)).toEqual(createInitialState(home))
    expect(sanitizeBrowserState({ tabs: [] }, home)).toEqual(createInitialState(home))

    const repaired = sanitizeBrowserState(
      {
        tabs: [
          { id: 't2', entries: [{ ref: home, scrollTop: 'bad' }], index: 9, pinned: false },
          { id: 't5', entries: [{ ref: post, scrollTop: 42 }], index: -3, pinned: true },
          { id: 'bad', entries: [] },
        ],
        activeId: 'missing',
        nextId: 2,
        closedTabs: [{ tab: { id: 't9', entries: [{ ref: other, scrollTop: 0 }], index: 0, pinned: true }, originalIndex: 1 }],
      },
      home,
    )
    expect(repaired.tabs.map((t) => t.id)).toEqual(['t5', 't2'])
    expect(repaired.tabs[0]!.pinned).toBe(true)
    expect('pinned' in repaired.tabs[1]!).toBe(false)
    expect(repaired.tabs[1]!.entries[0]!.scrollTop).toBe(0)
    expect(repaired.tabs[1]!.index).toBe(0)
    expect(repaired.tabs[0]!.index).toBe(0)
    expect(repaired.activeId).toBe('t5')
    expect(repaired.nextId).toBe(10)
    expect('pinned' in repaired.closedTabs[0]!.tab).toBe(false)
  })

  it('keeps new operations pure on deeply frozen inputs', () => {
    let base = createInitialState(home)
    base = openTab(base, post, { foreground: true }).state
    base = togglePinTab(base, 't1')
    base = closeTab(base, 't2', home)
    const frozen = freeze(base)
    const snapshot = structuredClone(frozen)
    expect(() => {
      togglePinTab(frozen, 't1')
      closeTab(frozen, 't1', home)
      closeTab(frozen, 't1', home, { force: true })
      reopenClosedTab(frozen)
      reorderTab(frozen, 't1', 0)
      sanitizeBrowserState(frozen, home)
    }).not.toThrow()
    expect(frozen).toEqual(snapshot)
  })
})
