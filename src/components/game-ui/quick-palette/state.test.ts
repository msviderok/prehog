import { describe, expect, it } from 'vite-plus/test'
import {
  createInitialPaletteState,
  filterCommands,
  moveSelection,
  recordExecution,
  setCategory,
  setOpen,
  setQuery,
  togglePin,
  type PaletteState,
  type QuickCommand,
} from './state'

const commands = Object.freeze([
  Object.freeze({ id: 'mute', label: 'Mute all sound', category: 'audio', shortcut: '⇧ M' }),
  Object.freeze({
    id: 'map',
    label: 'Open floor map',
    category: 'scene',
    description: 'Jump between halls',
    keywords: Object.freeze(['navigate', 'travel']),
  }),
  Object.freeze({
    id: 'publish',
    label: 'Publish floor version',
    category: 'scene',
    disabled: true,
  }),
  Object.freeze({ id: 'music', label: 'Toggle ambient music', category: 'audio', shortcut: '⇧ B' }),
  Object.freeze({ id: 'camera', label: 'Recenter camera', category: 'scene' }),
] as const satisfies readonly QuickCommand[])

const defaultState = Object.freeze(createInitialPaletteState())
const pinnedIds = Object.freeze(['music', 'map'])
const recentIds = Object.freeze(['camera', 'mute', 'map'])
const state: PaletteState = Object.freeze({
  ...defaultState,
  open: true,
  query: '  floor ',
  category: 'scene',
  activeIndex: 2,
  pinnedIds,
  recentIds,
})

const ids = (results: readonly QuickCommand[]) => results.map((command) => command.id)
const filterState = Object.freeze({ ...defaultState, pinnedIds, recentIds })

describe('createInitialPaletteState', () => {
  it('uses the default closed state', () => {
    expect(defaultState).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    })
  })

  it('keeps the last five unique pins and first five unique recents', () => {
    const initial = createInitialPaletteState(
      Object.freeze({
        open: true,
        pinnedIds: Object.freeze(['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g']),
        recentIds: Object.freeze(['x', 'y', 'x', '1', '2', '3', '4']),
      }),
    )

    expect(initial.open).toBe(true)
    expect(initial.pinnedIds).toEqual(['c', 'd', 'e', 'f', 'g'])
    expect(initial.recentIds).toEqual(['x', 'y', '1', '2', '3'])
  })
})

describe('filterCommands', () => {
  it('partitions pinned commands first in input order and keeps disabled commands', () => {
    const result = filterCommands(commands, filterState)
    expect(ids(result)).toEqual(['map', 'music', 'mute', 'publish', 'camera'])
    expect(result.find((command) => command.id === 'publish')?.disabled).toBe(true)
    expect(ids(commands)).toEqual(['mute', 'map', 'publish', 'music', 'camera'])
  })

  it('limits results to the chosen category or pins', () => {
    expect(ids(filterCommands(commands, { ...filterState, category: 'scene' }))).toEqual(['map', 'publish', 'camera'])
    expect(ids(filterCommands(commands, { ...filterState, category: 'pinned' }))).toEqual(['map', 'music'])
    expect(ids(filterCommands(commands, { ...filterState, category: 'pinned', query: 'ambient' }))).toEqual(['music'])
  })

  it('matches all case-insensitive tokens across label and keyword fields', () => {
    expect(ids(filterCommands(commands, { ...filterState, query: '  FLOOR\tNaViGaTe  ' }))).toEqual(['map'])
    expect(filterCommands(commands, { ...filterState, query: 'floor ambient' })).toEqual([])
  })

  it('searches shortcut and description text', () => {
    expect(ids(filterCommands(commands, { ...filterState, query: '⇧ b' }))).toEqual(['music'])
    expect(ids(filterCommands(commands, { ...filterState, query: 'between halls' }))).toEqual(['map'])
  })

  it('treats a whitespace-only query as empty and returns a fresh array', () => {
    const result = filterCommands(commands, { ...defaultState, query: '  \t\n  ' })
    expect(result).toEqual(commands)
    expect(result).not.toBe(commands)
  })
})

describe('filter and open state changes', () => {
  it('preserves filters when opening and resets them when closing', () => {
    const opened = setOpen({ ...state, open: false }, true)
    expect(opened).toEqual({ ...state, activeIndex: 0 })

    const closed = setOpen(state, false)
    expect(closed).toEqual({ ...state, open: false, query: '', category: 'all', activeIndex: 0 })
    expect(closed.pinnedIds).toBe(pinnedIds)
    expect(closed.recentIds).toBe(recentIds)
  })

  it('stores the raw query and resets selection on either filter change', () => {
    expect(setQuery(state, '  new query ')).toEqual({
      ...state,
      query: '  new query ',
      activeIndex: 0,
    })
    expect(setCategory(state, 'audio')).toEqual({ ...state, category: 'audio', activeIndex: 0 })
  })
})

describe('moveSelection', () => {
  it('wraps in both directions', () => {
    expect(moveSelection({ ...state, activeIndex: 4 }, 1, commands).activeIndex).toBe(0)
    expect(moveSelection({ ...state, activeIndex: 0 }, -1, commands).activeIndex).toBe(4)
  })

  it('skips disabled commands in either direction', () => {
    expect(moveSelection({ ...state, activeIndex: 1 }, 1, commands).activeIndex).toBe(3)
    expect(moveSelection({ ...state, activeIndex: 3 }, -1, commands).activeIndex).toBe(1)
  })

  it('starts at the first or last enabled command when out of bounds', () => {
    const disabled = commands[2]
    const visible = Object.freeze([disabled, commands[0], commands[1], disabled])

    expect(moveSelection({ ...state, activeIndex: -1 }, 1, visible).activeIndex).toBe(1)
    expect(moveSelection({ ...state, activeIndex: -1 }, -1, visible).activeIndex).toBe(2)
    expect(moveSelection({ ...state, activeIndex: visible.length }, 1, visible).activeIndex).toBe(1)
    expect(moveSelection({ ...state, activeIndex: visible.length }, -1, visible).activeIndex).toBe(2)
  })

  it('keeps the sole enabled command selected when wrapping', () => {
    const visible = Object.freeze([commands[2], commands[0]])
    expect(moveSelection({ ...state, activeIndex: 1 }, 1, visible).activeIndex).toBe(1)
    expect(moveSelection({ ...state, activeIndex: 1 }, -1, visible).activeIndex).toBe(1)
  })

  it('clears the index with no enabled commands', () => {
    expect(moveSelection(state, 1, Object.freeze([])).activeIndex).toBe(-1)
    expect(moveSelection(state, -1, Object.freeze([commands[2]])).activeIndex).toBe(-1)
  })
})

describe('togglePin', () => {
  it('appends and removes a pin while preserving selection', () => {
    const added = togglePin(state, 'camera')
    expect(added).toEqual({ ...state, pinnedIds: ['music', 'map', 'camera'] })
    expect(togglePin(Object.freeze(added), 'map')).toEqual({
      ...state,
      pinnedIds: ['music', 'camera'],
    })
  })

  it('drops the oldest pin at capacity', () => {
    const full = Object.freeze({ ...state, pinnedIds: Object.freeze(['a', 'b', 'c', 'd', 'e']) })
    expect(togglePin(full, 'f').pinnedIds).toEqual(['b', 'c', 'd', 'e', 'f'])
  })
})

describe('recordExecution', () => {
  it('moves an existing id to the front, applies the custom cap, and resets the palette', () => {
    const executed = recordExecution(state, 'map', 2)
    expect(executed).toEqual({
      ...state,
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      recentIds: ['map', 'camera'],
    })
    expect(executed.pinnedIds).toBe(pinnedIds)
  })

  it('keeps no more than five recents by default', () => {
    const full = Object.freeze({ ...state, recentIds: Object.freeze(['a', 'b', 'c', 'd', 'e']) })
    expect(recordExecution(full, 'f').recentIds).toEqual(['f', 'a', 'b', 'c', 'd'])
    expect(recordExecution(full, 'f', 0).recentIds).toEqual([])
  })
})

it('returns fresh values without changing frozen inputs', () => {
  const snapshot = { ...state, pinnedIds: [...state.pinnedIds], recentIds: [...state.recentIds] }
  const commandSnapshot = structuredClone(commands)
  const initial = createInitialPaletteState(state)
  expect(initial).not.toBe(state)
  expect(initial.pinnedIds).not.toBe(state.pinnedIds)
  expect(initial.recentIds).not.toBe(state.recentIds)
  expect(filterCommands(commands, state)).not.toBe(commands)

  const changed = [
    setOpen(state, true),
    setOpen(state, false),
    setQuery(state, state.query),
    setCategory(state, state.category),
    moveSelection(state, 1, commands),
    togglePin(state, 'map'),
    togglePin(state, 'camera'),
    recordExecution(state, 'map'),
  ]
  for (const result of changed) expect(result).not.toBe(state)
  expect(commands).toEqual(commandSnapshot)
  expect(state).toEqual(snapshot)
})
