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

const CMD_RECENTER: QuickCommand = Object.freeze({
  id: 'scene.recenter',
  label: 'Recenter camera',
  category: 'scene',
  shortcut: 'C',
  description: 'Snap view back to player',
  keywords: Object.freeze(['focus', 'follow']),
})
const CMD_MAP: QuickCommand = Object.freeze({
  id: 'scene.map',
  label: 'Open floor map',
  category: 'scene',
  shortcut: 'M',
  description: 'Jump between halls',
  keywords: Object.freeze(['navigate', 'teleport']),
})
const CMD_MUTE: QuickCommand = Object.freeze({
  id: 'audio.mute',
  label: 'Mute all sound',
  category: 'audio',
  shortcut: '⇧ Z',
  description: 'Silence audio and voice',
  keywords: Object.freeze(['volume', 'silence']),
})
const CMD_MUSIC: QuickCommand = Object.freeze({
  id: 'audio.music',
  label: 'Toggle ambient music',
  category: 'audio',
  shortcut: '⇧ B',
  description: 'Play hall soundtrack',
  keywords: Object.freeze(['bgm', 'audio']),
})
const CMD_PUBLISH: QuickCommand = Object.freeze({
  id: 'debug.publish',
  label: 'Publish floor version',
  category: 'debug',
  shortcut: '⇧ P',
  description: 'Requires editor access',
  keywords: Object.freeze(['release', 'editor']),
  disabled: true,
})

const FIXTURE: readonly QuickCommand[] = Object.freeze([CMD_RECENTER, CMD_MAP, CMD_MUTE, CMD_MUSIC, CMD_PUBLISH])

function freezeState(state: PaletteState): PaletteState {
  return Object.freeze({
    ...state,
    pinnedIds: Object.freeze([...state.pinnedIds]),
    recentIds: Object.freeze([...state.recentIds]),
  })
}

describe('quick-palette state', () => {
  it('creates exact default initial state', () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    })
  })

  it('dedupes and caps initial pinnedIds (keeps last MAX_PINNED) and recentIds (keeps first MAX_RECENT)', () => {
    const pinnedInput = Object.freeze(['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g'])
    const recentInput = Object.freeze(['x', 'y', 'x', '1', '2', '3', '4'])
    const state = createInitialPaletteState({
      open: true,
      pinnedIds: pinnedInput,
      recentIds: recentInput,
    })

    expect(state.open).toBe(true)
    expect(state.pinnedIds).toEqual(['c', 'd', 'e', 'f', 'g'])
    expect(state.pinnedIds).toHaveLength(MAX_PINNED)
    expect(state.recentIds).toEqual(['x', 'y', '1', '2', '3'])
    expect(state.recentIds).toHaveLength(MAX_RECENT)
  })

  describe('filterCommands', () => {
    it('filters by all, pinned, and single category while keeping disabled commands and preserving stable pinned-first order', () => {
      const state = freezeState(
        createInitialPaletteState({
          pinnedIds: ['debug.publish', 'audio.mute'],
        }),
      )

      const all = filterCommands(FIXTURE, state)
      expect(all.map((c) => c.id)).toEqual([
        'audio.mute',
        'debug.publish',
        'scene.recenter',
        'scene.map',
        'audio.music',
      ])
      expect(all).not.toBe(FIXTURE)

      const pinned = filterCommands(FIXTURE, { ...state, category: 'pinned' })
      expect(pinned.map((c) => c.id)).toEqual(['audio.mute', 'debug.publish'])

      const audio = filterCommands(FIXTURE, { ...state, category: 'audio' })
      expect(audio.map((c) => c.id)).toEqual(['audio.mute', 'audio.music'])

      const debug = filterCommands(FIXTURE, { ...state, category: 'debug' })
      expect(debug.map((c) => c.id)).toEqual(['debug.publish'])
    })

    it('matches multi-token AND across label, keywords, description, and shortcut case-insensitively', () => {
      const base = freezeState(createInitialPaletteState())

      expect(filterCommands(FIXTURE, { ...base, query: 'CAMERA   FOLLOW' }).map((c) => c.id)).toEqual([
        'scene.recenter',
      ])
      expect(filterCommands(FIXTURE, { ...base, query: 'soundtrack' }).map((c) => c.id)).toEqual(['audio.music'])
      expect(filterCommands(FIXTURE, { ...base, query: '⇧ z' }).map((c) => c.id)).toEqual(['audio.mute'])
      expect(filterCommands(FIXTURE, { ...base, query: '   \t\n  ' }).map((c) => c.id)).toEqual(
        FIXTURE.map((c) => c.id),
      )
      expect(filterCommands(FIXTURE, { ...base, query: 'camera silence' })).toEqual([])
    })

    it('does not mutate input commands array', () => {
      const snapshot = FIXTURE.map((c) => ({ ...c }))
      filterCommands(FIXTURE, createInitialPaletteState({ pinnedIds: ['audio.music'] }))
      expect(FIXTURE).toEqual(snapshot)
    })
  })

  it('setOpen preserves query/category on open and resets them on close while keeping pinned/recent', () => {
    const initial = freezeState({
      open: false,
      query: 'mute',
      category: 'audio',
      activeIndex: 3,
      pinnedIds: ['audio.mute'],
      recentIds: ['scene.map'],
    })

    const opened = setOpen(initial, true)
    expect(opened).toEqual({
      open: true,
      query: 'mute',
      category: 'audio',
      activeIndex: 0,
      pinnedIds: ['audio.mute'],
      recentIds: ['scene.map'],
    })

    const closed = setOpen(freezeState({ ...opened, activeIndex: 2 }), false)
    expect(closed).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['audio.mute'],
      recentIds: ['scene.map'],
    })
  })

  it('setQuery and setCategory reset activeIndex to 0 and store raw query', () => {
    const base = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 4 })

    const withQuery = setQuery(base, '  map ')
    expect(withQuery.query).toBe('  map ')
    expect(withQuery.activeIndex).toBe(0)

    const withCategory = setCategory(base, 'audio')
    expect(withCategory.category).toBe('audio')
    expect(withCategory.activeIndex).toBe(0)
  })

  describe('moveSelection', () => {
    const list: readonly QuickCommand[] = Object.freeze([
      CMD_RECENTER, // enabled (0)
      CMD_PUBLISH, // disabled (1)
      CMD_MUTE, // enabled (2)
      CMD_PUBLISH, // disabled (3)
    ])

    it('moves +1 and -1 with wrap-around while skipping disabled items', () => {
      const s0 = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 0 })
      const s1 = moveSelection(s0, 1, list)
      expect(s1.activeIndex).toBe(2)

      const s2 = moveSelection(s1, 1, list)
      expect(s2.activeIndex).toBe(0)

      const sBack = moveSelection(s0, -1, list)
      expect(sBack.activeIndex).toBe(2)

      const sBackAgain = moveSelection(sBack, -1, list)
      expect(sBackAgain.activeIndex).toBe(0)
    })

    it('recovers from out-of-bounds activeIndex (-1 and n) to first or last enabled', () => {
      const neg = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: -1 })
      expect(moveSelection(neg, 1, list).activeIndex).toBe(0)
      expect(moveSelection(neg, -1, list).activeIndex).toBe(2)

      const over = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: list.length })
      expect(moveSelection(over, 1, list).activeIndex).toBe(0)
      expect(moveSelection(over, -1, list).activeIndex).toBe(2)
    })

    it('returns -1 for empty or all-disabled lists', () => {
      const base = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 0 })
      expect(moveSelection(base, 1, []).activeIndex).toBe(-1)
      expect(moveSelection(base, -1, [CMD_PUBLISH, CMD_PUBLISH]).activeIndex).toBe(-1)
    })
  })

  it('togglePin adds, removes, drops oldest on 6th pin, and leaves activeIndex unchanged', () => {
    let state = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 2 })
    state = freezeState(togglePin(state, '1'))
    expect(state.pinnedIds).toEqual(['1'])
    expect(state.activeIndex).toBe(2)

    state = freezeState(togglePin(state, '1'))
    expect(state.pinnedIds).toEqual([])

    for (const id of ['1', '2', '3', '4', '5', '6']) {
      state = freezeState(togglePin(state, id))
    }
    expect(state.pinnedIds).toEqual(['2', '3', '4', '5', '6'])
    expect(state.pinnedIds).toHaveLength(MAX_PINNED)
    expect(state.activeIndex).toBe(2)
  })

  it('recordExecution moves id to front, dedupes, honors maxRecent, closes and resets filters, keeps pins', () => {
    const initial = freezeState({
      open: true,
      query: 'sound',
      category: 'audio',
      activeIndex: 2,
      pinnedIds: ['scene.map'],
      recentIds: ['a', 'b', 'c'],
    })

    const next = recordExecution(initial, 'b', 2)
    expect(next).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['b', 'a'],
    })
  })

  it('keeps every function pure on frozen inputs', () => {
    const frozen = freezeState({
      open: true,
      query: 'map',
      category: 'scene',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })
    const snapshot = structuredClone({
      ...frozen,
      pinnedIds: [...frozen.pinnedIds],
      recentIds: [...frozen.recentIds],
    })

    const results = [
      setOpen(frozen, false),
      setOpen(frozen, true),
      setQuery(frozen, 'audio'),
      setCategory(frozen, 'audio'),
      moveSelection(frozen, 1, FIXTURE),
      togglePin(frozen, 'audio.mute'),
      togglePin(frozen, 'scene.map'),
      recordExecution(frozen, 'scene.recenter'),
    ]

    for (const result of results) {
      expect(result).not.toBe(frozen)
    }
    expect(filterCommands(FIXTURE, frozen)).not.toBe(FIXTURE)
    expect(frozen).toEqual(snapshot)
  })
})
