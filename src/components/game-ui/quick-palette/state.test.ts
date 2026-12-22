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

const commands: readonly QuickCommand[] = Object.freeze(
  [
    {
      id: 'camera',
      label: 'Recenter camera',
      category: 'scene',
      shortcut: 'C',
      keywords: ['focus', 'follow'],
    },
    {
      id: 'markers',
      label: 'Toggle markers',
      category: 'scene',
      shortcut: 'G',
      description: 'Show or hide pips',
    },
    {
      id: 'publish',
      label: 'Publish floor',
      category: 'scene',
      keywords: ['release'],
      disabled: true,
    },
    {
      id: 'mute',
      label: 'Mute all sound',
      category: 'audio',
      shortcut: '⇧ M',
      keywords: ['volume'],
    },
    {
      id: 'music',
      label: 'Toggle music',
      category: 'audio',
      shortcut: '⇧ B',
      keywords: ['soundtrack'],
    },
  ].map((cmd) => Object.freeze(cmd) as QuickCommand),
)

const enabled = (id: string): QuickCommand => ({ id, label: id, category: 'scene' })
const disabled = (id: string): QuickCommand => ({ ...enabled(id), disabled: true })

function makeState(overrides: Partial<PaletteState> = {}): PaletteState {
  const state = { ...createInitialPaletteState(), ...overrides }
  return Object.freeze({
    ...state,
    pinnedIds: Object.freeze([...state.pinnedIds]),
    recentIds: Object.freeze([...state.recentIds]),
  })
}

const ids = (list: readonly QuickCommand[]) => list.map((cmd) => cmd.id)
const filterIds = (overrides: Partial<PaletteState> = {}) => ids(filterCommands(commands, makeState(overrides)))

describe('createInitialPaletteState', () => {
  it('returns the closed default state', () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    })
  })

  it('dedupes and caps pinned (last 5) and recent (first 5) ids', () => {
    const state = createInitialPaletteState({
      open: true,
      pinnedIds: Object.freeze(['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g']),
      recentIds: Object.freeze(['x', 'y', 'x', '1', '2', '3', '4']),
    })
    expect(state.open).toBe(true)
    expect(state.pinnedIds).toEqual(['c', 'd', 'e', 'f', 'g'])
    expect(state.recentIds).toEqual(['x', 'y', '1', '2', '3'])
  })
})

describe('filterCommands', () => {
  it('filters by category', () => {
    expect(filterIds()).toEqual(['camera', 'markers', 'publish', 'mute', 'music'])
    expect(filterIds({ category: 'audio' })).toEqual(['mute', 'music'])
    expect(filterIds({ category: 'pinned', pinnedIds: ['music', 'camera'] })).toEqual(['camera', 'music'])
    expect(filterIds({ category: 'pinned' })).toEqual([])
  })

  it('requires every token to match, across any field', () => {
    expect(filterIds({ query: 'toggle soundtrack' })).toEqual(['music'])
    expect(filterIds({ query: 'toggle volume' })).toEqual([])
  })

  it('matches case-insensitively, including shortcut and description', () => {
    expect(filterIds({ query: 'RECENTER' })).toEqual(['camera'])
    expect(filterIds({ query: '⇧ b' })).toEqual(['music'])
    expect(filterIds({ query: 'PIPS' })).toEqual(['markers'])
  })

  it('lists pinned commands first, keeping input order in each half', () => {
    expect(filterIds({ pinnedIds: ['music', 'markers'] })).toEqual(['markers', 'music', 'camera', 'publish', 'mute'])
  })

  it('keeps disabled commands and ignores recentIds', () => {
    expect(filterIds({ query: 'release' })).toEqual(['publish'])
    expect(filterIds({ recentIds: ['music'] })).toEqual(ids(commands))
  })

  it('treats a whitespace-only query as no filter and returns a new array', () => {
    const result = filterCommands(commands, makeState({ query: '   ' }))
    expect(result).toEqual(commands)
    expect(result).not.toBe(commands)
  })
})

describe('setOpen', () => {
  const state = makeState({
    query: 'mu',
    category: 'audio',
    activeIndex: 2,
    pinnedIds: ['a'],
    recentIds: ['b'],
  })

  it('keeps query and category when opening', () => {
    expect(setOpen(state, true)).toEqual({ ...state, open: true, activeIndex: 0 })
  })

  it('resets query, category and index when closing', () => {
    expect(setOpen(makeState({ ...state, open: true }), false)).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['a'],
      recentIds: ['b'],
    })
  })
})

describe('setQuery / setCategory', () => {
  it('stores the value and resets activeIndex', () => {
    const state = makeState({ activeIndex: 3 })
    expect(setQuery(state, ' Mute ')).toEqual({ ...state, query: ' Mute ', activeIndex: 0 })
    expect(setCategory(state, 'debug')).toEqual({ ...state, category: 'debug', activeIndex: 0 })
  })
})

describe('moveSelection', () => {
  const move = (activeIndex: number, delta: 1 | -1, visible: readonly QuickCommand[]) =>
    moveSelection(makeState({ activeIndex }), delta, Object.freeze(visible)).activeIndex

  it('steps and wraps in both directions', () => {
    const visible = [enabled('a'), enabled('b'), enabled('c')]
    expect(move(0, 1, visible)).toBe(1)
    expect(move(2, 1, visible)).toBe(0)
    expect(move(2, -1, visible)).toBe(1)
    expect(move(0, -1, visible)).toBe(2)
  })

  it('skips disabled commands in both directions', () => {
    const visible = [enabled('a'), disabled('b'), enabled('c'), disabled('d')]
    expect(move(0, 1, visible)).toBe(2)
    expect(move(2, 1, visible)).toBe(0)
    expect(move(2, -1, visible)).toBe(0)
    expect(move(0, -1, visible)).toBe(2)
  })

  it('goes to the first or last enabled command from out of bounds', () => {
    const visible = [disabled('a'), enabled('b'), enabled('c'), disabled('d')]
    for (const start of [-1, visible.length, 99]) {
      expect(move(start, 1, visible)).toBe(1)
      expect(move(start, -1, visible)).toBe(2)
    }
  })

  it('stays on the only enabled command', () => {
    expect(move(1, 1, [disabled('a'), enabled('b')])).toBe(1)
    expect(move(1, -1, [disabled('a'), enabled('b')])).toBe(1)
  })

  it('returns -1 when nothing is selectable', () => {
    expect(move(0, 1, [])).toBe(-1)
    expect(move(0, -1, [disabled('a'), disabled('b')])).toBe(-1)
  })
})

describe('togglePin', () => {
  it('adds and removes a pin without moving the selection', () => {
    const state = makeState({ pinnedIds: ['a', 'b'], activeIndex: 2 })
    expect(togglePin(state, 'c')).toEqual({ ...state, pinnedIds: ['a', 'b', 'c'] })
    expect(togglePin(state, 'a')).toEqual({ ...state, pinnedIds: ['b'] })
  })

  it('drops the oldest pin beyond the cap', () => {
    const next = togglePin(makeState({ pinnedIds: ['a', 'b', 'c', 'd', 'e'] }), 'f')
    expect(next.pinnedIds).toEqual(['b', 'c', 'd', 'e', 'f'])
    expect(next.pinnedIds).toHaveLength(MAX_PINNED)
  })
})

describe('recordExecution', () => {
  const state = makeState({
    open: true,
    query: 'mu',
    category: 'audio',
    activeIndex: 1,
    pinnedIds: ['p'],
    recentIds: ['a', 'b', 'c', 'd', 'e'],
  })

  it('moves the id to the front, closes and resets, keeping pins', () => {
    expect(recordExecution(state, 'c')).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['p'],
      recentIds: ['c', 'a', 'b', 'd', 'e'],
    })
  })

  it('caps recents at the default or a custom maximum', () => {
    expect(recordExecution(state, 'z').recentIds).toEqual(['z', 'a', 'b', 'c', 'd'])
    expect(recordExecution(state, 'z', 2).recentIds).toEqual(['z', 'a'])
  })
})

describe('purity', () => {
  const transitions: Record<string, (state: PaletteState) => unknown> = {
    filterCommands: (s) => filterCommands(commands, s),
    'setOpen(true)': (s) => setOpen(s, true),
    'setOpen(false)': (s) => setOpen(s, false),
    setQuery: (s) => setQuery(s, s.query),
    setCategory: (s) => setCategory(s, s.category),
    moveSelection: (s) => moveSelection(s, 1, commands),
    'moveSelection (empty)': (s) => moveSelection(s, 1, []),
    'togglePin (add)': (s) => togglePin(s, 'music'),
    'togglePin (remove)': (s) => togglePin(s, 'camera'),
    recordExecution: (s) => recordExecution(s, 'mute'),
  }

  it.each(Object.entries(transitions))('%s returns a new value and leaves its input alone', (_name, run) => {
    const state = makeState({
      open: true,
      query: 'm',
      pinnedIds: ['camera'],
      recentIds: ['mute', 'music'],
    })
    const snapshot = structuredClone(state)
    const commandsSnapshot = structuredClone(commands)
    expect(run(state)).not.toBe(state)
    expect(state).toEqual(snapshot)
    expect(commands).toEqual(commandsSnapshot)
  })
})
