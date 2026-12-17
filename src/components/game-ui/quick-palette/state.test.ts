import { describe, expect, it } from 'vite-plus/test'
import {
  MAX_PINNED,
  MAX_RECENT,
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

const FIXTURE: readonly QuickCommand[] = Object.freeze([
  Object.freeze({
    id: 'scene.recenter',
    label: 'Recenter camera',
    category: 'scene' as const,
    shortcut: 'C',
    description: 'Snap back to avatar',
    keywords: Object.freeze(['camera', 'focus', 'center']),
  }),
  Object.freeze({
    id: 'scene.map',
    label: 'Open floor map',
    category: 'scene' as const,
    shortcut: 'M',
    description: 'Jump between halls',
    keywords: Object.freeze(['teleport', 'hall']),
  }),
  Object.freeze({
    id: 'audio.mute',
    label: 'Mute all sound',
    category: 'audio' as const,
    shortcut: '⇧ M',
    description: 'Silence music and voice',
    keywords: Object.freeze(['volume', 'silence']),
  }),
  Object.freeze({
    id: 'audio.music',
    label: 'Toggle ambient music',
    category: 'audio' as const,
    shortcut: '⇧ Z',
    description: 'Start or stop soundtrack',
    keywords: Object.freeze(['bgm', 'soundtrack']),
  }),
  Object.freeze({
    id: 'debug.publish',
    label: 'Publish floor version',
    category: 'debug' as const,
    shortcut: '⇧ P',
    description: 'Requires editor access',
    keywords: Object.freeze(['release', 'editor']),
    disabled: true,
  }),
])

function freezeState(state: PaletteState): PaletteState {
  return Object.freeze({
    ...state,
    pinnedIds: Object.freeze([...state.pinnedIds]),
    recentIds: Object.freeze([...state.recentIds]),
  })
}

describe('quick-palette state', () => {
  it('createInitialPaletteState returns exact default object', () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    })
  })

  it('dedupes and caps pinnedIds (keep last MAX_PINNED) and recentIds (keep first MAX_RECENT)', () => {
    const state = createInitialPaletteState({
      open: true,
      pinnedIds: ['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g'],
      recentIds: ['x', 'y', 'x', '1', '2', '3', '4'],
    })
    expect(state.open).toBe(true)
    expect(state.pinnedIds).toEqual(['c', 'd', 'e', 'f', 'g'])
    expect(state.pinnedIds).toHaveLength(MAX_PINNED)
    expect(state.recentIds).toEqual(['x', 'y', '1', '2', '3'])
    expect(state.recentIds).toHaveLength(MAX_RECENT)
  })

  describe('filterCommands', () => {
    it('filters by all, pinned, and single category', () => {
      const base = createInitialPaletteState({ pinnedIds: ['audio.mute', 'scene.map'] })

      expect(filterCommands(FIXTURE, base).map((c) => c.id)).toEqual([
        'scene.map',
        'audio.mute',
        'scene.recenter',
        'audio.music',
        'debug.publish',
      ])

      expect(filterCommands(FIXTURE, { ...base, category: 'pinned' }).map((c) => c.id)).toEqual([
        'scene.map',
        'audio.mute',
      ])

      expect(filterCommands(FIXTURE, { ...base, category: 'audio' }).map((c) => c.id)).toEqual([
        'audio.mute',
        'audio.music',
      ])
    })

    it('supports multi-token AND across fields, case-insensitive, matching shortcut and description', () => {
      const base = createInitialPaletteState()

      // label + keyword across fields, mixed case
      expect(filterCommands(FIXTURE, { ...base, query: 'CAMERA Focus' }).map((c) => c.id)).toEqual(['scene.recenter'])

      // description match
      expect(filterCommands(FIXTURE, { ...base, query: 'editor access' }).map((c) => c.id)).toEqual(['debug.publish'])

      // shortcut match
      expect(filterCommands(FIXTURE, { ...base, query: '⇧ z' }).map((c) => c.id)).toEqual(['audio.music'])

      // whitespace-only query does not filter
      expect(filterCommands(FIXTURE, { ...base, query: '   \t  ' })).toHaveLength(FIXTURE.length)
    })

    it('keeps disabled commands, preserves stable pinned-first order, and returns a new array without mutating input', () => {
      const state = createInitialPaletteState({ pinnedIds: ['debug.publish', 'audio.music'] })
      const snapshot = [...FIXTURE]
      const result = filterCommands(FIXTURE, state)

      expect(result).not.toBe(FIXTURE)
      expect(FIXTURE).toEqual(snapshot)
      // Relative input order within pinned half: audio.music appears before debug.publish in FIXTURE
      expect(result.map((c) => c.id)).toEqual([
        'audio.music',
        'debug.publish',
        'scene.recenter',
        'scene.map',
        'audio.mute',
      ])
      expect(result.some((c) => c.disabled)).toBe(true)
    })
  })

  it('setOpen(true) keeps query/category while setOpen(false) resets query/category/activeIndex and keeps pinned/recent', () => {
    const start = freezeState({
      open: false,
      query: 'mute',
      category: 'audio',
      activeIndex: 2,
      pinnedIds: ['audio.mute'],
      recentIds: ['scene.map'],
    })

    const opened = setOpen(start, true)
    expect(opened).toEqual({
      open: true,
      query: 'mute',
      category: 'audio',
      activeIndex: 0,
      pinnedIds: ['audio.mute'],
      recentIds: ['scene.map'],
    })

    const closed = setOpen(freezeState({ ...opened, activeIndex: 3 }), false)
    expect(closed).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['audio.mute'],
      recentIds: ['scene.map'],
    })
  })

  it('setQuery and setCategory reset activeIndex to 0', () => {
    const start = freezeState({
      ...createInitialPaletteState({ open: true }),
      activeIndex: 3,
    })

    const withQuery = setQuery(start, '  map ')
    expect(withQuery.query).toBe('  map ')
    expect(withQuery.activeIndex).toBe(0)

    const withCat = setCategory(start, 'debug')
    expect(withCat.category).toBe('debug')
    expect(withCat.activeIndex).toBe(0)
  })

  describe('moveSelection', () => {
    it('wraps +1 / -1 and skips disabled commands in both directions', () => {
      // Index 4 (debug.publish) is disabled
      const atLastEnabled = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 3 })
      expect(moveSelection(atLastEnabled, 1, FIXTURE).activeIndex).toBe(0)

      const atFirstEnabled = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 0 })
      expect(moveSelection(atFirstEnabled, -1, FIXTURE).activeIndex).toBe(3)
    })

    it('handles out-of-bounds start (-1 and n) by landing on first / last enabled', () => {
      const below = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: -1 })
      expect(moveSelection(below, 1, FIXTURE).activeIndex).toBe(0)
      expect(moveSelection(below, -1, FIXTURE).activeIndex).toBe(3)

      const above = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: FIXTURE.length })
      expect(moveSelection(above, 1, FIXTURE).activeIndex).toBe(0)
      expect(moveSelection(above, -1, FIXTURE).activeIndex).toBe(3)
    })

    it('returns activeIndex -1 for empty list or all-disabled list', () => {
      const start = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 0 })
      expect(moveSelection(start, 1, []).activeIndex).toBe(-1)
      expect(moveSelection(start, -1, [FIXTURE[4]!]).activeIndex).toBe(-1)
    })
  })

  it('togglePin adds, removes, and caps at MAX_PINNED by dropping the oldest', () => {
    let state = freezeState(createInitialPaletteState())
    state = freezeState(togglePin(state, 'a'))
    expect(state.pinnedIds).toEqual(['a'])

    state = freezeState(togglePin(state, 'a'))
    expect(state.pinnedIds).toEqual([])

    for (const id of ['1', '2', '3', '4', '5']) {
      state = freezeState(togglePin(state, id))
    }
    expect(state.pinnedIds).toEqual(['1', '2', '3', '4', '5'])

    const sixth = togglePin(state, '6')
    expect(sixth.pinnedIds).toEqual(['2', '3', '4', '5', '6'])
    expect(sixth.pinnedIds).toHaveLength(MAX_PINNED)
  })

  it('recordExecution moves id to front, dedupes, honors custom maxRecent, closes and resets filters while keeping pins', () => {
    const start = freezeState({
      open: true,
      query: 'sound',
      category: 'audio',
      activeIndex: 2,
      pinnedIds: ['scene.map'],
      recentIds: ['a', 'b', 'c'],
    })

    const next = recordExecution(start, 'b', 2)
    expect(next).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['b', 'a'],
    })
  })

  it('all state transitions are pure and leave frozen inputs untouched', () => {
    const original = freezeState({
      open: true,
      query: 'map',
      category: 'scene',
      activeIndex: 1,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })
    const snapshot = structuredClone({
      ...original,
      pinnedIds: [...original.pinnedIds],
      recentIds: [...original.recentIds],
    })

    const results = [
      setOpen(original, false),
      setOpen(original, true),
      setQuery(original, 'audio'),
      setCategory(original, 'audio'),
      moveSelection(original, 1, FIXTURE),
      togglePin(original, 'audio.music'),
      recordExecution(original, 'scene.recenter'),
    ]

    for (const result of results) {
      expect(result).not.toBe(original)
    }
    expect(original).toEqual(snapshot)
  })
})
