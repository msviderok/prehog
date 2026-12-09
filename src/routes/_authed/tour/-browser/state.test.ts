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
