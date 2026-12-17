import { describe, expect, it } from 'vite-plus/test'
import {
  createInitialPaletteState,
  filterCommands,
  MAX_PINNED,
  moveSelection,
  recordExecution,
  setCategory,
  setOpen,
  setQuery,
  togglePin,
  type QuickCommand,
} from './state'

const cmds: QuickCommand[] = [
  { id: 'a', label: 'Reset camera', category: 'scene', shortcut: 'R', keywords: ['view'] },
  { id: 'b', label: 'Mute audio', category: 'audio', description: 'Silence all sound' },
  { id: 'c', label: 'Disabled', category: 'debug', disabled: true },
  { id: 'd', label: 'Wave', category: 'social', keywords: ['emote'] },
]

describe('createInitialPaletteState', () => {
  it('defaults', () => {
    expect(createInitialPaletteState()).toEqual({
      open: false, query: '', category: 'all', activeIndex: 0, pinnedIds: [], recentIds: [],
    })
  })
  it('dedupes and caps', () => {
    const s = createInitialPaletteState({ pinnedIds: ['1', '1', '2', '3', '4', '5', '6'], recentIds: ['a', 'a', 'b', 'c', 'd', 'e', 'f'] })
    expect(s.pinnedIds).toEqual(['2', '3', '4', '5', '6'])
    expect(s.recentIds).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})

describe('filterCommands', () => {
  const base = { query: '', category: 'all' as const, pinnedIds: [] as string[], recentIds: [] }
  it('filters by category and pinned', () => {
    expect(filterCommands(cmds, { ...base, category: 'audio' }).map((c) => c.id)).toEqual(['b'])
    expect(filterCommands(cmds, { ...base, category: 'pinned', pinnedIds: ['d'] }).map((c) => c.id)).toEqual(['d'])
  })
  it('multi-token query across fields', () => {
    expect(filterCommands(cmds, { ...base, query: '  SILENCE mute ' }).map((c) => c.id)).toEqual(['b'])
    expect(filterCommands(cmds, { ...base, query: 'emote' }).map((c) => c.id)).toEqual(['d'])
    expect(filterCommands(cmds, { ...base, query: 'r' }).map((c) => c.id)).toContain('a')
    expect(filterCommands(cmds, { ...base, query: 'zzz' })).toEqual([])
  })
  it('pinned first, stable, keeps disabled', () => {
    expect(filterCommands(cmds, { ...base, pinnedIds: ['d', 'b'] }).map((c) => c.id)).toEqual(['b', 'd', 'a', 'c'])
  })
})

describe('transitions', () => {
  it('open/close', () => {
    const s = { ...createInitialPaletteState({ pinnedIds: ['a'] }), query: 'x', category: 'audio' as const, activeIndex: 2 }
    expect(setOpen(s, true)).toMatchObject({ open: true, activeIndex: 0, query: 'x', pinnedIds: ['a'] })
    expect(setOpen(s, false)).toMatchObject({ open: false, query: '', category: 'all', activeIndex: 0, pinnedIds: ['a'] })
  })
  it('query/category reset index', () => {
    const s = { ...createInitialPaletteState(), activeIndex: 3 }
    expect(setQuery(s, 'q')).toMatchObject({ query: 'q', activeIndex: 0 })
    expect(setCategory(s, 'debug')).toMatchObject({ category: 'debug', activeIndex: 0 })
  })
  it('moveSelection skips disabled and wraps', () => {
    const s = createInitialPaletteState()
    expect(moveSelection({ ...s, activeIndex: 1 }, 1, cmds).activeIndex).toBe(3)
    expect(moveSelection({ ...s, activeIndex: 3 }, 1, cmds).activeIndex).toBe(0)
    expect(moveSelection({ ...s, activeIndex: 0 }, -1, cmds).activeIndex).toBe(3)
    expect(moveSelection({ ...s, activeIndex: -1 }, 1, cmds).activeIndex).toBe(0)
    expect(moveSelection({ ...s, activeIndex: 99 }, -1, [cmds[0]!, cmds[2]!]).activeIndex).toBe(0)
    expect(moveSelection(s, 1, [cmds[2]!]).activeIndex).toBe(-1)
    expect(moveSelection(s, 1, []).activeIndex).toBe(-1)
  })
  it('togglePin caps and removes', () => {
    let s = createInitialPaletteState()
    for (const id of ['1', '2', '3', '4', '5', '6']) s = togglePin(s, id)
    expect(s.pinnedIds).toEqual(['2', '3', '4', '5', '6'])
    expect(s.pinnedIds).toHaveLength(MAX_PINNED)
    expect(togglePin(s, '4').pinnedIds).toEqual(['2', '3', '5', '6'])
  })
  it('recordExecution', () => {
    const s = { ...createInitialPaletteState({ recentIds: ['a', 'b', 'c'] }), open: true, query: 'q', category: 'audio' as const, activeIndex: 2 }
    expect(recordExecution(s, 'c')).toMatchObject({ recentIds: ['c', 'a', 'b'], open: false, query: '', category: 'all', activeIndex: 0 })
    expect(recordExecution(s, 'z', 2).recentIds).toEqual(['z', 'a'])
  })
  it('is pure', () => {
    const pinned = Object.freeze(['a'])
    const s = Object.freeze(createInitialPaletteState({ pinnedIds: pinned }))
    togglePin(s, 'b'); recordExecution(s, 'x'); setOpen(s, true); moveSelection(s, 1, cmds)
    expect(s.pinnedIds).toEqual(['a'])
    expect(s.recentIds).toEqual([])
    expect(s.open).toBe(false)
  })
})
