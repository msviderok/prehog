import { refKey } from './sites'
import type { BrowserState, BrowserTab, ClosedTab, HistoryEntry, PageRef } from './types'

export const MAX_TABS = 12
export const MAX_CLOSED_TABS = 10

function newTab(id: number, ref: PageRef): BrowserTab {
  return { id: `t${id}`, entries: [{ ref, scrollTop: 0 }], index: 0 }
}

function unpinTab(tab: BrowserTab): BrowserTab {
  return { id: tab.id, entries: tab.entries, index: tab.index }
}

function countPinned(tabs: BrowserTab[]): number {
  let count = 0
  for (const tab of tabs) {
    if (tab.pinned) count++
  }
  return count
}

function parseTabIdNumber(id: string): number | null {
  const match = /^t(\d+)$/.exec(id)
  if (!match) return null
  const num = Number(match[1])
  return Number.isSafeInteger(num) ? num : null
}

function isValidRef(value: unknown): value is PageRef {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).kind === 'string'
  )
}

function sanitizeTab(raw: unknown): BrowserTab | null {
  if (typeof raw !== 'object' || raw === null) return null
  const record = raw as Record<string, unknown>
  if (typeof record.id !== 'string' || record.id.length === 0) return null
  if (!Array.isArray(record.entries) || record.entries.length === 0) return null

  const entries: HistoryEntry[] = []
  for (const rawEntry of record.entries) {
    if (typeof rawEntry !== 'object' || rawEntry === null) continue
    const entryRecord = rawEntry as Record<string, unknown>
    if (!isValidRef(entryRecord.ref)) continue
    const scrollTop =
      typeof entryRecord.scrollTop === 'number' && Number.isFinite(entryRecord.scrollTop)
        ? entryRecord.scrollTop
        : 0
    entries.push({ ref: entryRecord.ref, scrollTop })
  }
  if (entries.length === 0) return null

  const rawIndex =
    typeof record.index === 'number' && Number.isFinite(record.index) ? Math.trunc(record.index) : 0
  const index = Math.max(0, Math.min(rawIndex, entries.length - 1))

  if (record.pinned === true) {
    return { id: record.id, entries, index, pinned: true }
  }
  return { id: record.id, entries, index }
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

export function togglePinTab(state: BrowserState, id: string): BrowserState {
  const index = state.tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return state
  const target = state.tabs[index]!
  const oldPinnedCount = countPinned(state.tabs)
  const rest = state.tabs.filter((tab) => tab.id !== id)

  if (!target.pinned) {
    const pinned: BrowserTab = { ...target, pinned: true }
    const tabs = [...rest.slice(0, oldPinnedCount), pinned, ...rest.slice(oldPinnedCount)]
    return { ...state, tabs }
  }

  const unpinned = unpinTab(target)
  const insertAt = oldPinnedCount - 1
  const tabs = [...rest.slice(0, insertAt), unpinned, ...rest.slice(insertAt)]
  return { ...state, tabs }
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
  const active = state.tabs[activeIndex]
  const insertAt = active?.pinned ? countPinned(state.tabs) : activeIndex + 1
  const tabs = [...state.tabs.slice(0, insertAt), tab, ...state.tabs.slice(insertAt)]
  return {
    state: {
      ...state,
      tabs,
      activeId: foreground ? tab.id : state.activeId,
      nextId: state.nextId + 1,
    },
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
  const target = state.tabs[index]!
  if (target.pinned && !options?.force) return state

  const closedEntry: ClosedTab = { tab: unpinTab(target), originalIndex: index }
  const closedTabs = [closedEntry, ...state.closedTabs].slice(0, MAX_CLOSED_TABS)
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
  if (state.closedTabs.length === 0 || state.tabs.length >= MAX_TABS) {
    return { state, reopened: null }
  }
  const [entry, ...remainingClosed] = state.closedTabs
  const idTaken = state.tabs.some((tab) => tab.id === entry!.tab.id)
  const id = idTaken ? `t${state.nextId}` : entry!.tab.id
  const nextId = idTaken ? state.nextId + 1 : state.nextId
  const restoredTab: BrowserTab = {
    id,
    entries: entry!.tab.entries,
    index: entry!.tab.index,
  }
  const minIndex = countPinned(state.tabs)
  const insertAt = Math.max(minIndex, Math.min(entry!.originalIndex, state.tabs.length))
  const tabs = [...state.tabs.slice(0, insertAt), restoredTab, ...state.tabs.slice(insertAt)]
  return {
    state: {
      ...state,
      tabs,
      activeId: restoredTab.id,
      nextId,
      closedTabs: remainingClosed,
    },
    reopened: restoredTab.id,
  }
}

export function reorderTab(state: BrowserState, id: string, toIndex: number): BrowserState {
  const fromIndex = state.tabs.findIndex((tab) => tab.id === id)
  if (fromIndex < 0) return state
  const target = state.tabs[fromIndex]!
  const pinnedCount = countPinned(state.tabs)
  const min = target.pinned ? 0 : pinnedCount
  const max = target.pinned ? pinnedCount - 1 : state.tabs.length - 1
  const clamped = Math.max(min, Math.min(toIndex, max))
  if (clamped === fromIndex) return state
  const rest = state.tabs.filter((tab) => tab.id !== id)
  const tabs = [...rest.slice(0, clamped), target, ...rest.slice(clamped)]
  return { ...state, tabs }
}

export function sanitizeBrowserState(raw: unknown, home: PageRef): BrowserState {
  if (typeof raw !== 'object' || raw === null) return createInitialState(home)
  const record = raw as Record<string, unknown>
  if (!Array.isArray(record.tabs)) return createInitialState(home)

  const validTabs: BrowserTab[] = []
  for (const item of record.tabs) {
    const sanitized = sanitizeTab(item)
    if (sanitized) validTabs.push(sanitized)
  }
  if (validTabs.length === 0) return createInitialState(home)

  const pinned = validTabs.filter((tab) => tab.pinned === true)
  const unpinned = validTabs.filter((tab) => tab.pinned !== true)
  const tabs = [...pinned, ...unpinned]

  const closedTabs: ClosedTab[] = []
  if (Array.isArray(record.closedTabs)) {
    for (const item of record.closedTabs) {
      if (closedTabs.length >= MAX_CLOSED_TABS) break
      if (typeof item !== 'object' || item === null) continue
      const entryRecord = item as Record<string, unknown>
      const tab = sanitizeTab(entryRecord.tab)
      if (!tab) continue
      const originalIndex =
        typeof entryRecord.originalIndex === 'number' && Number.isFinite(entryRecord.originalIndex)
          ? Math.max(0, Math.trunc(entryRecord.originalIndex))
          : 0
      closedTabs.push({ tab: unpinTab(tab), originalIndex })
    }
  }

  const activeId =
    typeof record.activeId === 'string' && tabs.some((tab) => tab.id === record.activeId)
      ? record.activeId
      : tabs[0]!.id

  let maxId = 0
  for (const tab of tabs) {
    const num = parseTabIdNumber(tab.id)
    if (num !== null && num > maxId) maxId = num
  }
  for (const entry of closedTabs) {
    const num = parseTabIdNumber(entry.tab.id)
    if (num !== null && num > maxId) maxId = num
  }
  const minNextId = Math.max(maxId + 1, tabs.length + 1)
  const nextId =
    typeof record.nextId === 'number' && Number.isInteger(record.nextId) && record.nextId >= minNextId
      ? record.nextId
      : minNextId

  return { tabs, activeId, nextId, closedTabs }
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
