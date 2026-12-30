import { describe, expect, it } from 'vite-plus/test'
import {
  activeTab,
  closeTab,
  createInitialState,
  currentEntry,
  goBack,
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
import type { BrowserState, PageRef } from './types'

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

/** t1..tN, all unpinned, t1 active. */
function withTabs(count: number): BrowserState {
  let state = createInitialState(home)
  for (let i = 1; i < count; i++) {
    const result = openTab(state, post, { foreground: false })
    state = result.state
  }
  // reorder into t1, t2, ... for readability
  return { ...state, tabs: [...state.tabs].sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1))) }
}
const ids = (state: BrowserState) => state.tabs.map((tab) => tab.id)
const pins = (state: BrowserState) => state.tabs.map((tab) => !!tab.pinned)

describe('initial state', () => {
  it('starts with empty closed-tab history', () => {
    expect(createInitialState(home).closedTabs).toEqual([])
    expect(MAX_CLOSED_TABS).toBe(10)
  })
})

describe('navigate dedupe', () => {
  it('returns the identical state when navigating to the current ref', () => {
    const state = saveScroll(createInitialState(home), 50)
    expect(navigate(state, { kind: 'home', siteId: 'yedynka' })).toBe(state)
  })

  it('preserves forward history when navigating to the current ref', () => {
    const back = goBack(navigate(createInitialState(home), post))
    const same = navigate(back, home)
    expect(same).toBe(back)
    expect(activeTab(same).entries).toHaveLength(2)
  })
})

describe('togglePinTab', () => {
  it('returns state for unknown ids', () => {
    const state = withTabs(2)
    expect(togglePinTab(state, 'nope')).toBe(state)
  })

  it('moves pinned tabs to the end of the pinned group', () => {
    let state = withTabs(4)
    state = togglePinTab(state, 't3')
    expect(ids(state)).toEqual(['t3', 't1', 't2', 't4'])
    state = togglePinTab(state, 't4')
    expect(ids(state)).toEqual(['t3', 't4', 't1', 't2'])
    expect(pins(state)).toEqual([true, true, false, false])
  })

  it('unpins to the start of the unpinned group without pinned:false clutter', () => {
    let state = togglePinTab(togglePinTab(withTabs(4), 't2'), 't3')
    state = togglePinTab(state, 't2')
    expect(ids(state)).toEqual(['t3', 't2', 't1', 't4'])
    expect(state.tabs[1]).not.toHaveProperty('pinned')
  })

  it('does not mutate frozen input', () => {
    const state = freeze(withTabs(3))
    expect(() => togglePinTab(state, 't2')).not.toThrow()
  })
})

describe('openTab with pinned tabs', () => {
  it('inserts after the pinned group when the active tab is pinned', () => {
    const state = togglePinTab(togglePinTab(withTabs(3), 't1'), 't2')
    expect(ids(state)).toEqual(['t1', 't2', 't3'])
    const { state: next, opened } = openTab(state, other, { foreground: true })
    expect(ids(next)).toEqual(['t1', 't2', opened, 't3'])
    expect(next.tabs[2]).not.toHaveProperty('pinned')
    expect(next.activeId).toBe(opened)
  })

  it('keeps inserting after the active unpinned tab', () => {
    const state = togglePinTab(withTabs(3), 't1')
    const active = { ...state, activeId: 't2' }
    expect(ids(openTab(active, other, { foreground: false }).state)).toEqual(['t1', 't2', 't4', 't3'])
  })

  it('preserves closedTabs', () => {
    const state = closeTab(withTabs(2), 't2', home)
    expect(openTab(state, post, { foreground: false }).state.closedTabs).toEqual(state.closedTabs)
  })
})

describe('closeTab with pins and history', () => {
  it('refuses to close a pinned tab without force', () => {
    const state = togglePinTab(withTabs(2), 't2')
    expect(closeTab(state, 't2', home)).toBe(state)
  })

  it('force-closes a pinned tab and records an unpinned snapshot', () => {
    const state = togglePinTab(withTabs(2), 't2')
    const closed = closeTab(state, 't2', home, { force: true })
    expect(ids(closed)).toEqual(['t1'])
    expect(closed.closedTabs).toHaveLength(1)
    expect(closed.closedTabs[0]!.originalIndex).toBe(0)
    expect(closed.closedTabs[0]!.tab).not.toHaveProperty('pinned')
  })

  it('records closed tabs LIFO and caps them', () => {
    let state = withTabs(MAX_TABS)
    for (let i = 2; i <= MAX_TABS; i++) state = closeTab(state, `t${i}`, home)
    expect(state.closedTabs).toHaveLength(MAX_CLOSED_TABS)
    expect(state.closedTabs[0]!.tab.id).toBe(`t${MAX_TABS}`)
  })

  it('keeps closed history when the last tab is replaced by a home tab', () => {
    const state = closeTab(navigate(createInitialState(home), post), 't1', home)
    expect(ids(state)).toEqual(['t2'])
    expect(state.closedTabs[0]!.tab.entries.map((entry) => entry.ref)).toEqual([home, post])
  })

  it('force-closing the sole pinned tab spawns an unpinned home tab', () => {
    const state = closeTab(togglePinTab(createInitialState(home), 't1'), 't1', home, { force: true })
    expect(state.tabs).toEqual([{ id: 't2', entries: [{ ref: home, scrollTop: 0 }], index: 0 }])
    expect(state.closedTabs).toHaveLength(1)
  })

  it('activates the rightmost pinned tab when the last unpinned tab closes', () => {
    const state = togglePinTab(togglePinTab(withTabs(3), 't1'), 't2')
    const closed = closeTab({ ...state, activeId: 't3' }, 't3', home)
    expect(ids(closed)).toEqual(['t1', 't2'])
    expect(closed.activeId).toBe('t2')
  })

  it('returns state for unknown ids', () => {
    const state = withTabs(2)
    expect(closeTab(state, 'x', home)).toBe(state)
  })
})

describe('reopenClosedTab', () => {
  it('returns identical state when nothing is closed', () => {
    const state = createInitialState(home)
    expect(reopenClosedTab(state)).toEqual({ state, reopened: null })
    expect(reopenClosedTab(state).state).toBe(state)
  })

  it('returns identical state when the tab limit is reached', () => {
    let state = closeTab(withTabs(MAX_TABS), 't5', home)
    state = openTab(state, post, { foreground: false }).state
    const result = reopenClosedTab(state)
    expect(result.reopened).toBeNull()
    expect(result.state).toBe(state)
  })

  it('restores history, scroll, original position and id, then activates it', () => {
    let state = withTabs(3)
    state = { ...state, activeId: 't2' }
    state = saveScroll(navigate(state, other), 120)
    const closed = closeTab(state, 't2', home)
    const { state: next, reopened } = reopenClosedTab(closed)
    expect(reopened).toBe('t2')
    expect(ids(next)).toEqual(['t1', 't2', 't3'])
    expect(next.activeId).toBe('t2')
    expect(next.nextId).toBe(closed.nextId)
    expect(next.closedTabs).toEqual([])
    expect(currentEntry(next)).toEqual({ ref: other, scrollTop: 120 })
    expect(activeTab(next).entries).toHaveLength(2)
  })

  it('assigns a fresh id when the old id is taken', () => {
    const closed = closeTab(createInitialState(home), 't1', home)
    const taken = { ...closed, tabs: [{ ...closed.tabs[0]!, id: 't1' }], activeId: 't1' }
    const { state, reopened } = reopenClosedTab(taken)
    expect(reopened).toBe(`t${taken.nextId}`)
    expect(state.nextId).toBe(taken.nextId + 1)
  })

  it('reopens a force-closed pinned tab unpinned and after the pinned group', () => {
    let state = togglePinTab(togglePinTab(withTabs(3), 't1'), 't2')
    state = closeTab(state, 't1', home, { force: true })
    const { state: next, reopened } = reopenClosedTab(state)
    expect(ids(next)).toEqual(['t2', 't1', 't3'])
    expect(reopened).toBe('t1')
    expect(next.tabs[1]).not.toHaveProperty('pinned')
  })

  it('clamps the insertion index to the end', () => {
    let state = closeTab(withTabs(4), 't4', home)
    state = closeTab(state, 't3', home)
    state = closeTab(state, 't2', home)
    const first = reopenClosedTab(state).state
    expect(ids(first)).toEqual(['t1', 't2'])
    const second = reopenClosedTab(first).state
    expect(ids(second)).toEqual(['t1', 't2', 't3'])
  })

  it('does not mutate frozen input', () => {
    const state = freeze(closeTab(withTabs(3), 't2', home))
    const snapshot = structuredClone(state)
    expect(() => reopenClosedTab(state)).not.toThrow()
    expect(state).toEqual(snapshot)
  })
})

describe('reorderTab', () => {
  it('returns state for unknown ids or no-op moves', () => {
    const state = withTabs(3)
    expect(reorderTab(state, 'x', 0)).toBe(state)
    expect(reorderTab(state, 't2', 1)).toBe(state)
  })

  it('moves unpinned tabs within the unpinned partition', () => {
    const state = togglePinTab(withTabs(4), 't1')
    expect(ids(reorderTab(state, 't4', 0))).toEqual(['t1', 't4', 't2', 't3'])
    expect(ids(reorderTab(state, 't2', 99))).toEqual(['t1', 't3', 't4', 't2'])
  })

  it('moves pinned tabs within the pinned partition', () => {
    const state = togglePinTab(togglePinTab(withTabs(4), 't1'), 't2')
    expect(ids(reorderTab(state, 't1', 3))).toEqual(['t2', 't1', 't3', 't4'])
    expect(reorderTab(state, 't2', 5)).toBe(state)
  })
})

describe('sanitizeBrowserState', () => {
  it('returns a fresh initial state for unusable input', () => {
    for (const raw of [null, undefined, 42, 'x', [], {}, { tabs: 'no' }, { tabs: [] }, { tabs: [{ id: 1 }] }])
      expect(sanitizeBrowserState(raw, home)).toEqual(createInitialState(home))
  })

  it('migrates a legacy state without closedTabs', () => {
    const legacy = { tabs: [{ id: 't1', entries: [{ ref: home, scrollTop: 0 }], index: 0 }], activeId: 't1', nextId: 2 }
    expect(sanitizeBrowserState(legacy, home)).toEqual({ ...legacy, closedTabs: [] })
  })

  it('repairs order, indexes, scroll, activeId and nextId', () => {
    const raw = {
      tabs: [
        { id: 't7', entries: [{ ref: home }], index: 5, pinned: false },
        {
          id: 't2',
          entries: [
            { ref: post, scrollTop: 10 },
            { ref: other, scrollTop: 'x' },
          ],
          index: -3,
          pinned: true,
        },
        { id: 'bad', entries: [] },
        { id: 't3', entries: [{ ref: { kind: 7 } }] },
      ],
      activeId: 'gone',
      nextId: 'nope',
      closedTabs: [
        { tab: { id: 't9', entries: [{ ref: home, scrollTop: 0 }], index: 0, pinned: true }, originalIndex: 1 },
        'junk',
      ],
    }
    const state = sanitizeBrowserState(raw, home)
    expect(ids(state)).toEqual(['t2', 't7'])
    expect(state.tabs[0]).toEqual({
      id: 't2',
      entries: [
        { ref: post, scrollTop: 10 },
        { ref: other, scrollTop: 0 },
      ],
      index: 0,
      pinned: true,
    })
    expect(state.tabs[1]).toEqual({ id: 't7', entries: [{ ref: home, scrollTop: 0 }], index: 0 })
    expect(state.activeId).toBe('t2')
    expect(state.nextId).toBe(10)
    expect(state.closedTabs).toEqual([
      { tab: { id: 't9', entries: [{ ref: home, scrollTop: 0 }], index: 0 }, originalIndex: 1 },
    ])
  })

  it('caps closed tabs and keeps a valid larger nextId', () => {
    const tab = { id: 't1', entries: [{ ref: home, scrollTop: 0 }], index: 0 }
    const closedTabs = Array.from({ length: 15 }, () => ({ tab, originalIndex: 0 }))
    const state = sanitizeBrowserState({ tabs: [tab], activeId: 't1', nextId: 50, closedTabs }, home)
    expect(state.closedTabs).toHaveLength(MAX_CLOSED_TABS)
    expect(state.nextId).toBe(50)
  })

  it('does not mutate frozen input', () => {
    const raw = freeze({
      tabs: [{ id: 't1', entries: [{ ref: home }], index: 9, pinned: false }],
      activeId: 't1',
      nextId: 1,
    })
    const snapshot = structuredClone(raw)
    expect(() => sanitizeBrowserState(raw, home)).not.toThrow()
    expect(raw).toEqual(snapshot)
  })
})
