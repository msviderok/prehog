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

const commands: readonly QuickCommand[] = Object.freeze([
  Object.freeze({
    id: 'map',
    label: 'Open map',
    category: 'scene',
    shortcut: 'M',
    description: 'Jump between halls',
    keywords: Object.freeze(['travel']),
  } as const),
  Object.freeze({
    id: 'camera',
    label: 'Recenter camera',
    category: 'scene',
    shortcut: 'C',
  } as const),
  Object.freeze({
    id: 'publish',
    label: 'Publish floor',
    category: 'scene',
    disabled: true,
  } as const),
  Object.freeze({
    id: 'mute',
    label: 'Mute sound',
    category: 'audio',
    shortcut: '⇧ X',
    keywords: Object.freeze(['Volume', 'silence']),
  } as const),
  Object.freeze({
    id: 'music',
    label: 'Toggle music',
    category: 'audio',
    keywords: Object.freeze(['volume']),
  } as const),
])

const byId = (id: string) => commands.filter((cmd) => cmd.id === id)

function makeState(overrides: Partial<PaletteState> = {}): PaletteState {
  const state = { ...createInitialPaletteState(), ...overrides }
  Object.freeze(state.pinnedIds)
  Object.freeze(state.recentIds)
  return Object.freeze(state)
}

const ids = (list: readonly QuickCommand[]) => list.map((cmd) => cmd.id)
const filter = (overrides: Partial<PaletteState> = {}) => ids(filterCommands(commands, makeState(overrides)))
const dirty = { open: true, query: 'mu', category: 'audio', activeIndex: 3 } as const
const closed = { open: false, query: '', category: 'all', activeIndex: 0 } as const

describe('createInitialPaletteState', () => {
  it('returns the default state', () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    })
    expect(createInitialPaletteState({ open: true }).open).toBe(true)
  })

  it('dedupes, keeping the last pins and the first recents', () => {
    const state = createInitialPaletteState({
      pinnedIds: Object.freeze(['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g']),
      recentIds: Object.freeze(['x', 'y', 'x', '1', '2', '3', '4']),
    })
    expect(state.pinnedIds).toEqual(['c', 'd', 'e', 'f', 'g'])
    expect(state.recentIds).toEqual(['x', 'y', '1', '2', '3'])
  })
})

describe('filterCommands', () => {
  it('filters by category and keeps disabled commands', () => {
    expect(filter()).toEqual(['map', 'camera', 'publish', 'mute', 'music'])
    expect(filter({ category: 'scene' })).toEqual(['map', 'camera', 'publish'])
    expect(filter({ category: 'pinned', pinnedIds: ['music', 'camera'] })).toEqual(['camera', 'music'])
    expect(filter({ category: 'pinned' })).toEqual([])
  })

  it('requires every token to match some field, ignoring case', () => {
    expect(filter({ query: 'VOLUME' })).toEqual(['mute', 'music'])
    expect(filter({ query: '  volume   Toggle ' })).toEqual(['music'])
    expect(filter({ query: 'volume camera' })).toEqual([])
  })

  it('matches shortcut and description', () => {
    expect(filter({ query: '⇧' })).toEqual(['mute'])
    expect(filter({ query: 'between' })).toEqual(['map'])
  })

  it('treats a whitespace-only query as no filter', () => {
    expect(filter({ query: '   ' })).toHaveLength(commands.length)
  })

  it('puts pinned commands first in input order', () => {
    expect(filter({ pinnedIds: ['music', 'camera'] })).toEqual(['camera', 'music', 'map', 'publish', 'mute'])
  })

  it('ignores recents and returns a new array', () => {
    expect(filter({ recentIds: ['music'] })).toEqual(ids(commands))
    expect(filterCommands(commands, makeState())).not.toBe(commands)
  })
})

describe('setOpen, setQuery and setCategory', () => {
  it('keeps the query and category when opening', () => {
    expect(setOpen(makeState({ ...dirty, open: false }), true)).toMatchObject({
      ...dirty,
      activeIndex: 0,
    })
  })

  it('resets filters but keeps pins and recents when closing', () => {
    const lists = { pinnedIds: ['a'], recentIds: ['b'] }
    expect(setOpen(makeState({ ...dirty, ...lists }), false)).toEqual({ ...closed, ...lists })
  })

  it('resets the highlight when filters change', () => {
    expect(setQuery(makeState(dirty), ' raw ')).toMatchObject({
      query: ' raw ',
      category: 'audio',
      activeIndex: 0,
    })
    expect(setCategory(makeState(dirty), 'pinned')).toMatchObject({
      query: 'mu',
      category: 'pinned',
      activeIndex: 0,
    })
  })
})

describe('moveSelection', () => {
  const move = (activeIndex: number, delta: 1 | -1, list = commands) =>
    moveSelection(makeState({ activeIndex }), delta, list).activeIndex

  it('wraps in both directions', () => {
    expect(move(4, 1)).toBe(0)
    expect(move(0, -1)).toBe(4)
  })

  it('skips disabled commands in both directions', () => {
    expect(move(1, 1)).toBe(3)
    expect(move(3, -1)).toBe(1)
  })

  it('enters from out of bounds at the first or last enabled command', () => {
    const list = [...byId('publish'), ...byId('map'), ...byId('mute'), ...byId('publish')]
    for (const start of [-1, list.length, 99]) {
      expect(move(start, 1, list)).toBe(1)
      expect(move(start, -1, list)).toBe(2)
    }
  })

  it('stays on a single enabled command', () => {
    expect(move(1, 1, [...byId('publish'), ...byId('map')])).toBe(1)
  })

  it('returns -1 when nothing is selectable', () => {
    expect(move(0, 1, [])).toBe(-1)
    expect(move(0, -1, [...byId('publish')])).toBe(-1)
  })
})

describe('togglePin', () => {
  it('adds and removes pins without moving the highlight', () => {
    const added = togglePin(makeState({ pinnedIds: ['a'], activeIndex: 2 }), 'b')
    expect(added).toMatchObject({ pinnedIds: ['a', 'b'], activeIndex: 2 })
    expect(togglePin(added, 'a').pinnedIds).toEqual(['b'])
  })

  it('drops the oldest pin past the cap', () => {
    const { pinnedIds } = togglePin(makeState({ pinnedIds: ['a', 'b', 'c', 'd', 'e'] }), 'f')
    expect(pinnedIds).toEqual(['b', 'c', 'd', 'e', 'f'])
    expect(pinnedIds).toHaveLength(MAX_PINNED)
  })
})

describe('recordExecution', () => {
  it('moves the id to the front, closes and resets, keeping pins', () => {
    const state = makeState({ ...dirty, pinnedIds: ['p'], recentIds: ['a', 'b', 'c'] })
    expect(recordExecution(state, 'b')).toEqual({
      ...closed,
      pinnedIds: ['p'],
      recentIds: ['b', 'a', 'c'],
    })
  })

  it('caps recents at the default and at a custom limit', () => {
    const state = makeState({ recentIds: ['a', 'b', 'c', 'd', 'e'] })
    expect(recordExecution(state, 'f').recentIds).toEqual(['f', 'a', 'b', 'c', 'd'])
    expect(recordExecution(state, 'f', 2).recentIds).toEqual(['f', 'a'])
  })
})

describe('purity', () => {
  it.each<[string, (state: PaletteState) => PaletteState]>([
    ['setOpen(true)', (s) => setOpen(s, true)],
    ['setOpen(false)', (s) => setOpen(s, false)],
    ['setQuery', (s) => setQuery(s, 'x')],
    ['setCategory', (s) => setCategory(s, 'scene')],
    ['moveSelection', (s) => moveSelection(s, 1, commands)],
    ['moveSelection with nothing selectable', (s) => moveSelection(s, 1, [])],
    ['togglePin add', (s) => togglePin(s, 'z')],
    ['togglePin remove', (s) => togglePin(s, 'a')],
    ['recordExecution', (s) => recordExecution(s, 'b')],
  ])('%s returns a new object and leaves its input alone', (_name, run) => {
    const state = makeState({ ...dirty, pinnedIds: ['a', 'b'], recentIds: ['a', 'b'] })
    const snapshot = structuredClone(state)
    expect(run(state)).not.toBe(state)
    expect(state).toEqual(snapshot)
  })

  it('filterCommands and createInitialPaletteState leave their inputs alone', () => {
    const snapshot = structuredClone(commands)
    const options = Object.freeze({
      pinnedIds: Object.freeze(['a', 'a']),
      recentIds: Object.freeze(['b', 'b']),
    })
    filterCommands(commands, makeState({ query: 'mu', pinnedIds: ['music'] }))
    createInitialPaletteState(options)
    expect(commands).toEqual(snapshot)
    expect(options).toEqual({ pinnedIds: ['a', 'a'], recentIds: ['b', 'b'] })
  })
})
