import { describe, expect, it } from 'vite-plus/test'
import {
  createInitialPaletteState,
  filterCommands,
  MAX_PINNED,
  MAX_RECENT,
  moveSelection,
  recordExecution,
  setCategory,
  setOpen,
  setQuery,
  togglePin,
  type PaletteState,
  type QuickCommand,
} from './state'

const command = (cmd: QuickCommand): QuickCommand =>
  Object.freeze({ ...cmd, keywords: cmd.keywords && Object.freeze([...cmd.keywords]) })

const COMMANDS: readonly QuickCommand[] = Object.freeze([
  command({
    id: 'camera',
    label: 'Recenter camera',
    category: 'scene',
    shortcut: 'C',
    keywords: ['focus', 'follow'],
  }),
  command({
    id: 'map',
    label: 'Open floor map',
    category: 'scene',
    shortcut: 'M',
    description: 'Jump between halls',
  }),
  command({
    id: 'mute',
    label: 'Mute all sound',
    category: 'audio',
    shortcut: '⇧ X',
    keywords: ['volume'],
  }),
  command({
    id: 'publish',
    label: 'Publish floor',
    category: 'scene',
    keywords: ['release'],
    disabled: true,
  }),
  command({
    id: 'music',
    label: 'Toggle music',
    category: 'audio',
    description: 'Hall soundtrack',
    keywords: ['bgm'],
  }),
])

const frozenState = (overrides: Partial<PaletteState> = {}): PaletteState => {
  const state = { ...createInitialPaletteState(), ...overrides }
  return Object.freeze({
    ...state,
    pinnedIds: Object.freeze([...state.pinnedIds]),
    recentIds: Object.freeze([...state.recentIds]),
  })
}

const ids = (commands: readonly QuickCommand[]) => commands.map((cmd) => cmd.id)
const filterIds = (overrides: Partial<PaletteState>) => ids(filterCommands(COMMANDS, frozenState(overrides)))
const list = (...disabled: boolean[]): QuickCommand[] =>
  disabled.map((isDisabled, i) => ({
    id: `${i}`,
    label: `${i}`,
    category: 'scene',
    disabled: isDisabled,
  }))
const moveFrom = (activeIndex: number, delta: 1 | -1, visible: readonly QuickCommand[]) =>
  moveSelection(frozenState({ activeIndex }), delta, visible).activeIndex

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
  })

  it('dedupes, keeps the last pins and the first recents', () => {
    const state = createInitialPaletteState({
      open: true,
      pinnedIds: ['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g'],
      recentIds: ['x', 'y', 'x', '1', '2', '3', '4'],
    })
    expect(state.open).toBe(true)
    expect(state.pinnedIds).toEqual(['c', 'd', 'e', 'f', 'g'])
    expect(state.recentIds).toEqual(['x', 'y', '1', '2', '3'])
    expect(state.pinnedIds).toHaveLength(MAX_PINNED)
    expect(state.recentIds).toHaveLength(MAX_RECENT)
  })
})

describe('filterCommands', () => {
  it('filters by category and keeps disabled commands', () => {
    expect(filterIds({ category: 'all' })).toEqual(['camera', 'map', 'mute', 'publish', 'music'])
    expect(filterIds({ category: 'scene' })).toEqual(['camera', 'map', 'publish'])
    expect(filterIds({ category: 'audio' })).toEqual(['mute', 'music'])
    expect(filterIds({ category: 'pinned' })).toEqual([])
    expect(filterIds({ category: 'pinned', pinnedIds: ['mute', 'map'] })).toEqual(['map', 'mute'])
  })

  it('requires every token, across any field', () => {
    expect(filterIds({ query: 'camera follow' })).toEqual(['camera'])
    expect(filterIds({ query: 'camera volume' })).toEqual([])
    expect(filterIds({ query: 'floor' })).toEqual(['map', 'publish'])
  })

  it('matches case-insensitively, including description and shortcut', () => {
    expect(filterIds({ query: '  MUTE ' })).toEqual(['mute'])
    expect(filterIds({ query: 'hall' })).toEqual(['map', 'music'])
    expect(filterIds({ query: '⇧ x' })).toEqual(['mute'])
  })

  it('combines category and query', () => {
    expect(filterIds({ category: 'audio', query: 'hall' })).toEqual(['music'])
  })

  it('treats a whitespace-only query as no filter', () => {
    expect(filterIds({ query: ' \t ' })).toEqual(ids(COMMANDS))
  })

  it('puts pinned commands first in input order', () => {
    expect(filterIds({ pinnedIds: ['music', 'map'] })).toEqual(['map', 'music', 'camera', 'mute', 'publish'])
  })

  it('ignores recents and returns a new array', () => {
    const result = filterCommands(COMMANDS, frozenState({ recentIds: ['music'] }))
    expect(result).toEqual(COMMANDS)
    expect(result).not.toBe(COMMANDS)
  })
})

describe('setOpen, setQuery, setCategory', () => {
  const state = frozenState({
    open: true,
    query: 'map',
    category: 'scene',
    activeIndex: 2,
    pinnedIds: ['map'],
    recentIds: ['mute'],
  })

  it('opening keeps the query and category', () => {
    expect(setOpen(state, true)).toEqual({ ...state, activeIndex: 0 })
  })

  it('closing resets the filters and keeps pins and recents', () => {
    expect(setOpen(state, false)).toEqual({
      ...state,
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
    })
  })

  it('changing a filter resets the selection', () => {
    expect(setQuery(state, ' raw ')).toEqual({ ...state, query: ' raw ', activeIndex: 0 })
    expect(setCategory(state, 'audio')).toEqual({ ...state, category: 'audio', activeIndex: 0 })
  })
})

describe('moveSelection', () => {
  it('steps and wraps in both directions', () => {
    const visible = list(false, false, false)
    expect(moveFrom(0, 1, visible)).toBe(1)
    expect(moveFrom(2, 1, visible)).toBe(0)
    expect(moveFrom(2, -1, visible)).toBe(1)
    expect(moveFrom(0, -1, visible)).toBe(2)
  })

  it('skips disabled commands in both directions', () => {
    const visible = list(true, false, true, false, true)
    expect(moveFrom(1, 1, visible)).toBe(3)
    expect(moveFrom(3, 1, visible)).toBe(1)
    expect(moveFrom(3, -1, visible)).toBe(1)
    expect(moveFrom(1, -1, visible)).toBe(3)
  })

  it('stays on the only enabled command', () => {
    expect(moveFrom(1, 1, list(true, false, true))).toBe(1)
    expect(moveFrom(0, -1, list(false))).toBe(0)
  })

  it('enters from out of bounds at the first or last enabled command', () => {
    const visible = list(true, false, false, true)
    for (const start of [-1, visible.length, 99]) {
      expect(moveFrom(start, 1, visible)).toBe(1)
      expect(moveFrom(start, -1, visible)).toBe(2)
    }
  })

  it('returns -1 when nothing is enabled', () => {
    expect(moveFrom(0, 1, [])).toBe(-1)
    expect(moveFrom(0, 1, list(true, true))).toBe(-1)
    expect(moveFrom(1, -1, list(true, true))).toBe(-1)
  })
})

describe('togglePin', () => {
  it('adds and removes without touching the selection', () => {
    const state = frozenState({ activeIndex: 3, pinnedIds: ['a', 'b'] })
    expect(togglePin(state, 'c')).toEqual({ ...state, pinnedIds: ['a', 'b', 'c'] })
    expect(togglePin(state, 'a')).toEqual({ ...state, pinnedIds: ['b'] })
  })

  it('drops the oldest pin past the limit', () => {
    const next = togglePin(frozenState({ pinnedIds: ['a', 'b', 'c', 'd', 'e'] }), 'f')
    expect(next.pinnedIds).toEqual(['b', 'c', 'd', 'e', 'f'])
  })
})

describe('recordExecution', () => {
  const state = frozenState({
    open: true,
    query: 'map',
    category: 'scene',
    activeIndex: 2,
    pinnedIds: ['map'],
    recentIds: ['a', 'b', 'c', 'd', 'e'],
  })

  it('moves the command to the front, closes and resets the filters', () => {
    expect(recordExecution(state, 'c')).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['map'],
      recentIds: ['c', 'a', 'b', 'd', 'e'],
    })
  })

  it('caps recents at the default or given limit', () => {
    expect(recordExecution(state, 'f').recentIds).toEqual(['f', 'a', 'b', 'c', 'd'])
    expect(recordExecution(state, 'f', 2).recentIds).toEqual(['f', 'a'])
  })
})

describe('purity', () => {
  const cases: [string, (state: PaletteState) => unknown][] = [
    ['filterCommands', (s) => filterCommands(COMMANDS, s)],
    ['setOpen (open)', (s) => setOpen(s, true)],
    ['setOpen (close)', (s) => setOpen(s, false)],
    ['setQuery', (s) => setQuery(s, 'x')],
    ['setCategory', (s) => setCategory(s, 'audio')],
    ['moveSelection', (s) => moveSelection(s, 1, COMMANDS)],
    ['togglePin (add)', (s) => togglePin(s, 'music')],
    ['togglePin (remove)', (s) => togglePin(s, 'map')],
    ['recordExecution', (s) => recordExecution(s, 'music')],
  ]

  it.each(cases)('%s returns a new value and leaves its input alone', (_name, run) => {
    const state = frozenState({
      open: true,
      query: 'a',
      pinnedIds: ['map', 'mute'],
      recentIds: ['mute', 'camera'],
    })
    const stateSnapshot = structuredClone(state)
    const commandsSnapshot = structuredClone(COMMANDS)
    expect(run(state)).not.toBe(state)
    expect(state).toEqual(stateSnapshot)
    expect(COMMANDS).toEqual(commandsSnapshot)
  })

  it('createInitialPaletteState copies its id lists', () => {
    const pinnedIds = Object.freeze(['a', 'a', 'b'])
    const recentIds = Object.freeze(['x'])
    const state = createInitialPaletteState({ pinnedIds, recentIds })
    expect(state.pinnedIds).not.toBe(pinnedIds)
    expect(state.recentIds).not.toBe(recentIds)
    expect(pinnedIds).toEqual(['a', 'a', 'b'])
  })
})
