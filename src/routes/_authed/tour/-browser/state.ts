import { refKey } from './sites'
import type { BrowserState, BrowserTab, ClosedTab, HistoryEntry, PageRef } from './types'

export const MAX_TABS = 12
export const MAX_CLOSED_TABS = 10

function newTab(id: number, ref: PageRef): BrowserTab {
  return { id: `t${id}`, entries: [{ ref, scrollTop: 0 }], index: 0 }
}

export function createInitialState(home: PageRef): BrowserState {
  const tab = newTab(1, home)
  return { tabs: [tab], activeId: tab.id, nextId: 2, closedTabs: [] }
}

export function activeTab(state: BrowserState): BrowserTab {
  return state.tabs.find((tab) => tab.id === state.activeId)!
}

export function currentEntry(state: BrowserState) {
  const tab = activeTab(state)
  return tab.entries[tab.index]!
}

function replaceTab(state: BrowserState, tab: BrowserTab): BrowserState {
  return {
    ...state,
    tabs: state.tabs.map((previous) => (previous.id === tab.id ? tab : previous)),
  }
}

export function navigate(state: BrowserState, ref: PageRef): BrowserState {
  if (refKey(currentEntry(state).ref) === refKey(ref)) return state
  const tab = activeTab(state)
  const entries = [...tab.entries.slice(0, tab.index + 1), { ref, scrollTop: 0 }]
  return replaceTab(state, { ...tab, entries, index: tab.index + 1 })
}

export function openTab(
  state: BrowserState,
  ref: PageRef,
  { foreground }: { foreground: boolean },
): {
  state: BrowserState
  opened: string | null
} {
  if (state.tabs.length >= MAX_TABS) return { state, opened: null }
  const tab = newTab(state.nextId, ref)
  const activeIndex = state.tabs.findIndex((candidate) => candidate.id === state.activeId)
  const index = state.tabs[activeIndex]?.pinned ? pinnedCount(state.tabs) : activeIndex + 1
  const tabs = [...state.tabs.slice(0, index), tab, ...state.tabs.slice(index)]
  return {
    state: { ...state, tabs, activeId: foreground ? tab.id : state.activeId, nextId: state.nextId + 1 },
    opened: tab.id,
  }
}

export function closeTab(
  state: BrowserState,
  id: string,
  home: PageRef,
  options?: { force?: boolean },
): BrowserState {
  const index = state.tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return state
  const closing = state.tabs[index]!
  if (closing.pinned && !options?.force) return state
  const closedTabs = [{ tab: unpinned(closing), originalIndex: index }, ...state.closedTabs].slice(
    0,
    MAX_CLOSED_TABS,
  )
  const tabs = state.tabs.filter((tab) => tab.id !== id)
  if (tabs.length === 0) {
    const tab = newTab(state.nextId, home)
    return { tabs: [tab], activeId: tab.id, nextId: state.nextId + 1, closedTabs }
  }
  return {
    ...state,
    tabs,
    closedTabs,
    activeId: id === state.activeId ? (tabs[index] ?? tabs[index - 1]!).id : state.activeId,
  }
}

export function reopenClosedTab(state: BrowserState): { state: BrowserState; reopened: string | null } {
  const [entry, ...rest] = state.closedTabs
  if (!entry || state.tabs.length >= MAX_TABS) return { state, reopened: null }
  const idTaken = state.tabs.some((tab) => tab.id === entry.tab.id)
  const tab: BrowserTab = { ...unpinned(entry.tab), id: idTaken ? `t${state.nextId}` : entry.tab.id }
  const index = clamp(entry.originalIndex, pinnedCount(state.tabs), state.tabs.length)
  return {
    state: {
      tabs: [...state.tabs.slice(0, index), tab, ...state.tabs.slice(index)],
      activeId: tab.id,
      nextId: idTaken ? state.nextId + 1 : state.nextId,
      closedTabs: rest,
    },
    reopened: tab.id,
  }
}

export function togglePinTab(state: BrowserState, id: string): BrowserState {
  const index = state.tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return state
  const tab = state.tabs[index]!
  const count = pinnedCount(state.tabs)
  const toggled: BrowserTab = tab.pinned ? unpinned(tab) : { ...tab, pinned: true }
  return { ...state, tabs: moveTo(state.tabs, index, tab.pinned ? count - 1 : count, toggled) }
}

export function reorderTab(state: BrowserState, id: string, toIndex: number): BrowserState {
  const index = state.tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return state
  const tab = state.tabs[index]!
  const count = pinnedCount(state.tabs)
  const target = tab.pinned
    ? clamp(toIndex, 0, count - 1)
    : clamp(toIndex, count, state.tabs.length - 1)
  if (target === index) return state
  return { ...state, tabs: moveTo(state.tabs, index, target, tab) }
}

export function activateTab(state: BrowserState, id: string): BrowserState {
  if (id === state.activeId || !state.tabs.some((tab) => tab.id === id)) return state
  return { ...state, activeId: id }
}

export function goBack(state: BrowserState): BrowserState {
  const tab = activeTab(state)
  return tab.index === 0 ? state : replaceTab(state, { ...tab, index: tab.index - 1 })
}

export function goForward(state: BrowserState): BrowserState {
  const tab = activeTab(state)
  return tab.index === tab.entries.length - 1 ? state : replaceTab(state, { ...tab, index: tab.index + 1 })
}

export function saveScroll(state: BrowserState, scrollTop: number): BrowserState {
  const tab = activeTab(state)
  const entry = tab.entries[tab.index]!
  if (entry.scrollTop === scrollTop) return state
  const entries = tab.entries.map((item, index) => (index === tab.index ? { ...item, scrollTop } : item))
  return replaceTab(state, { ...tab, entries })
}

function pinnedCount(tabs: readonly BrowserTab[]) {
  let count = 0
  while (tabs[count]?.pinned) count++
  return count
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(Number.isFinite(value) ? Math.trunc(value) : max, min), max)
}

function unpinned(tab: BrowserTab): BrowserTab {
  if (!('pinned' in tab)) return tab
  const { pinned: _pinned, ...rest } = tab
  return rest
}

function moveTo(tabs: readonly BrowserTab[], from: number, to: number, tab: BrowserTab): BrowserTab[] {
  const without = tabs.filter((_, index) => index !== from)
  return [...without.slice(0, to), tab, ...without.slice(to)]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sanitizeTab(raw: unknown): BrowserTab | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !Array.isArray(raw.entries)) return null
  if (raw.entries.length === 0) return null
  const entries: HistoryEntry[] = []
  for (const item of raw.entries) {
    if (!isRecord(item) || !isRecord(item.ref) || typeof item.ref.kind !== 'string') return null
    const scrollTop = typeof item.scrollTop === 'number' && Number.isFinite(item.scrollTop) ? item.scrollTop : 0
    entries.push({ ref: item.ref as unknown as PageRef, scrollTop })
  }
  const rawIndex = typeof raw.index === 'number' && Number.isFinite(raw.index) ? Math.trunc(raw.index) : 0
  const tab: BrowserTab = { id: raw.id, entries, index: clamp(rawIndex, 0, entries.length - 1) }
  if (raw.pinned === true) tab.pinned = true
  return tab
}

function numericId(id: string) {
  const match = /^t(\d+)$/.exec(id)
  return match ? Number(match[1]) : 0
}

export function sanitizeBrowserState(raw: unknown, home: PageRef): BrowserState {
  if (!isRecord(raw) || !Array.isArray(raw.tabs)) return createInitialState(home)
  const seen = new Set<string>()
  const valid: BrowserTab[] = []
  for (const item of raw.tabs) {
    const tab = sanitizeTab(item)
    if (tab && !seen.has(tab.id)) {
      seen.add(tab.id)
      valid.push(tab)
    }
  }
  if (valid.length === 0) return createInitialState(home)
  const tabs = [...valid.filter((tab) => tab.pinned), ...valid.filter((tab) => !tab.pinned)]
  const closedTabs: ClosedTab[] = []
  if (Array.isArray(raw.closedTabs)) {
    for (const item of raw.closedTabs) {
      if (closedTabs.length >= MAX_CLOSED_TABS) break
      if (!isRecord(item)) continue
      const tab = sanitizeTab(item.tab)
      if (!tab) continue
      const originalIndex =
        typeof item.originalIndex === 'number' && Number.isFinite(item.originalIndex)
          ? Math.max(0, Math.trunc(item.originalIndex))
          : 0
      closedTabs.push({ tab: unpinned(tab), originalIndex })
    }
  }
  const activeId =
    typeof raw.activeId === 'string' && tabs.some((tab) => tab.id === raw.activeId) ? raw.activeId : tabs[0]!.id
  const minNextId = Math.max(
    tabs.length + 1,
    ...tabs.map((tab) => numericId(tab.id) + 1),
    ...closedTabs.map((entry) => numericId(entry.tab.id) + 1),
  )
  const rawNextId = typeof raw.nextId === 'number' && Number.isInteger(raw.nextId) ? raw.nextId : 0
  return { tabs, activeId, nextId: Math.max(rawNextId, minNextId), closedTabs }
}
