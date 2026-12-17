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
  type PaletteState,
  type QuickCommand,
} from './state'

const freezeState = (s: PaletteState): PaletteState =>
  Object.freeze({ ...s, pinnedIds: Object.freeze([...s.pinnedIds]), recentIds: Object.freeze([...s.recentIds]) })

const CMDS: readonly QuickCommand[] = Object.freeze([
  Object.freeze({ id: 'a', label: 'Recenter camera', category: 'scene', shortcut: 'C', description: 'Snap view', keywords: Object.freeze(['focus', 'follow']) }),
  Object.freeze({ id: 'b', label: 'Open floor map', category: 'scene', shortcut: 'M', keywords: Object.freeze(['travel']) }),
  Object.freeze({ id: 'c', label: 'Mute all sound', category: 'audio', shortcut: '⇧ M', description: 'Silence music' }),
  Object.freeze({ id: 'd', label: 'Toggle music', category: 'audio', shortcut: '⇧ B', keywords: Object.freeze(['bgm']) }),
  Object.freeze({ id: 'e', label: 'Publish floor', category: 'scene', description: 'Requires editor', disabled: true }),
] as QuickCommand[])

const base = (over: Partial<PaletteState> = {}): PaletteState => freezeState({ ...createInitialPaletteState(), ...over })

describe('createInitialPaletteState', () => {
  it('returns exact default object', () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    })
  })
  it('dedupes and caps pinned/recent', () => {
    const s = createInitialPaletteState({
      open: true,
      pinnedIds: ['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g'],
      recentIds: ['x', 'y', 'x', '1', '2', '3', '4'],
    })
    expect(s.open).toBe(true)
    expect(s.pinnedIds).toEqual(['c', 'd', 'e', 'f', 'g'])
    expect(s.recentIds).toEqual(['x', 'y', '1', '2', '3'])
  })
})

describe('filterCommands', () => {
  const ids = (cmds: QuickCommand[]) => cmds.map((c) => c.id)
  it('all / pinned / single category', () => {
    expect(ids(filterCommands(CMDS, base()))).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(ids(filterCommands(CMDS, base({ category: 'pinned', pinnedIds: ['d', 'a'] })))).toEqual(['a', 'd'])
    expect(ids(filterCommands(CMDS, base({ category: 'audio' })))).toEqual(['c', 'd'])
  })
  it('multi-token AND across fields, case-insensitive', () => {
    expect(ids(filterCommands(CMDS, base({ query: 'RECENTER Follow' })))).toEqual(['a'])
    expect(ids(filterCommands(CMDS, base({ query: 'recenter travel' })))).toEqual([])
  })
  it('matches shortcut and description', () => {
    expect(ids(filterCommands(CMDS, base({ query: '⇧' })))).toEqual(['c', 'd'])
    expect(ids(filterCommands(CMDS, base({ query: 'silence' })))).toEqual(['c'])
  })
  it('pinned-first stable order (input order, not pinnedIds order)', () => {
    expect(ids(filterCommands(CMDS, base({ pinnedIds: ['d', 'b'] })))).toEqual(['b', 'd', 'a', 'c', 'e'])
  })
  it('keeps disabled, whitespace query = no filter, recent irrelevant', () => {
    expect(ids(filterCommands(CMDS, base({ query: '   ', recentIds: ['c'] })))).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(ids(filterCommands(CMDS, base({ query: 'publish' })))).toEqual(['e'])
  })
  it('returns a new array and does not mutate input', () => {
    const snap = JSON.parse(JSON.stringify(CMDS))
    const out = filterCommands(CMDS, base())
    expect(out).not.toBe(CMDS)
    expect(CMDS).toEqual(snap)
  })
})

describe('setOpen / setQuery / setCategory', () => {
  it('setOpen(true) keeps query/category', () => {
    const s = setOpen(base({ query: 'x', category: 'audio', activeIndex: 2 }), true)
    expect(s).toMatchObject({ open: true, query: 'x', category: 'audio', activeIndex: 0 })
  })
  it('setOpen(false) resets but keeps pinned/recent', () => {
    const s = setOpen(base({ open: true, query: 'x', category: 'audio', activeIndex: 2, pinnedIds: ['a'], recentIds: ['b'] }), false)
    expect(s).toEqual({ open: false, query: '', category: 'all', activeIndex: 0, pinnedIds: ['a'], recentIds: ['b'] })
  })
  it('setQuery / setCategory reset activeIndex', () => {
    expect(setQuery(base({ activeIndex: 3 }), ' Mu ')).toMatchObject({ query: ' Mu ', activeIndex: 0 })
    expect(setCategory(base({ activeIndex: 3 }), 'debug')).toMatchObject({ category: 'debug', activeIndex: 0 })
  })
})

describe('moveSelection', () => {
  const vis = filterCommands(CMDS, base()) // a b c d e(disabled)
  it('+1 / -1 wrap and skip disabled', () => {
    expect(moveSelection(base({ activeIndex: 0 }), 1, vis).activeIndex).toBe(1)
    expect(moveSelection(base({ activeIndex: 3 }), 1, vis).activeIndex).toBe(0)
    expect(moveSelection(base({ activeIndex: 0 }), -1, vis).activeIndex).toBe(3)
    const v2 = [CMDS[4]!, CMDS[0]!, CMDS[1]!]
    expect(moveSelection(base({ activeIndex: 1 }), -1, v2).activeIndex).toBe(2)
  })
  it('out-of-bounds start → first / last enabled', () => {
    expect(moveSelection(base({ activeIndex: -1 }), 1, vis).activeIndex).toBe(0)
    expect(moveSelection(base({ activeIndex: -1 }), -1, vis).activeIndex).toBe(3)
    expect(moveSelection(base({ activeIndex: 5 }), 1, vis).activeIndex).toBe(0)
    expect(moveSelection(base({ activeIndex: 5 }), -1, vis).activeIndex).toBe(3)
  })
  it('single enabled item lands on itself', () => {
    expect(moveSelection(base({ activeIndex: 1 }), 1, [CMDS[4]!, CMDS[0]!]).activeIndex).toBe(1)
  })
  it('all-disabled and empty → -1', () => {
    expect(moveSelection(base(), 1, [CMDS[4]!]).activeIndex).toBe(-1)
    expect(moveSelection(base(), -1, []).activeIndex).toBe(-1)
  })
})

describe('togglePin', () => {
  it('adds, removes, keeps activeIndex', () => {
    const s = togglePin(base({ activeIndex: 2 }), 'a')
    expect(s.pinnedIds).toEqual(['a'])
    expect(s.activeIndex).toBe(2)
    expect(togglePin(freezeState(s), 'a').pinnedIds).toEqual([])
  })
  it('6th pin drops oldest', () => {
    const s = togglePin(base({ pinnedIds: ['1', '2', '3', '4', '5'] }), '6')
    expect(s.pinnedIds).toEqual(['2', '3', '4', '5', '6'])
    expect(s.pinnedIds).toHaveLength(MAX_PINNED)
  })
})

describe('recordExecution', () => {
  it('moves to front, dedupes, closes and resets, keeps pins', () => {
    const s = recordExecution(
      base({ open: true, query: 'x', category: 'audio', activeIndex: 2, pinnedIds: ['p'], recentIds: ['a', 'b', 'c'] }),
      'b',
    )
    expect(s).toEqual({ open: false, query: '', category: 'all', activeIndex: 0, pinnedIds: ['p'], recentIds: ['b', 'a', 'c'] })
  })
  it('honours default and custom maxRecent', () => {
    expect(recordExecution(base({ recentIds: ['1', '2', '3', '4', '5'] }), 'n').recentIds).toEqual(['n', '1', '2', '3', '4'])
    expect(recordExecution(base({ recentIds: ['1', '2', '3'] }), 'n', 2).recentIds).toEqual(['n', '1'])
  })
})

describe('purity', () => {
  it('every function returns a new object and leaves frozen input intact', () => {
    const s = base({ open: true, query: 'mu', pinnedIds: ['a'], recentIds: ['b'], activeIndex: 1 })
    const snap = JSON.parse(JSON.stringify(s))
    const vis = filterCommands(CMDS, s)
    const outs = [
      setOpen(s, true),
      setOpen(s, false),
      setQuery(s, 'x'),
      setCategory(s, 'audio'),
      moveSelection(s, 1, vis),
      moveSelection(s, -1, []),
      togglePin(s, 'a'),
      togglePin(s, 'z'),
      recordExecution(s, 'c'),
    ]
    for (const o of outs) expect(o).not.toBe(s)
    expect(s).toEqual(snap)
  })
})
