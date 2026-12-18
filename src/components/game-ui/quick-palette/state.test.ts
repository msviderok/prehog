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

const COMMANDS: readonly QuickCommand[] = Object.freeze([
  Object.freeze({
    id: 'scene.recenter',
    label: 'Recenter camera',
    category: 'scene',
    shortcut: 'C',
    description: 'Snap back to player',
    keywords: Object.freeze(['focus', 'center']),
  }),
  Object.freeze({
    id: 'scene.map',
    label: 'Open map',
    category: 'scene',
    shortcut: 'M',
    description: 'Jump between halls',
    keywords: Object.freeze(['teleport', 'travel']),
  }),
  Object.freeze({
    id: 'audio.mute',
    label: 'Mute sound',
    category: 'audio',
    shortcut: '⇧ M',
    description: 'Silence everything',
    keywords: Object.freeze(['volume', 'quiet']),
  }),
  Object.freeze({
    id: 'audio.music',
    label: 'Toggle music',
    category: 'audio',
    shortcut: '⇧ B',
    description: 'Play ambient soundtrack',
    keywords: Object.freeze(['bgm', 'sound']),
  }),
  Object.freeze({
    id: 'debug.publish',
    label: 'Publish floor',
    category: 'debug',
    shortcut: '⇧ P',
    description: 'Requires editor access',
    keywords: Object.freeze(['release']),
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

  it('dedupes and caps pinnedIds (last MAX_PINNED) and recentIds (first MAX_RECENT)', () => {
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

  it('filterCommands handles categories, multi-token search, shortcuts, descriptions, pins, and disabled', () => {
    const base = freezeState(
      createInitialPaletteState({
        pinnedIds: ['audio.music', 'scene.map'],
      }),
    )

    // 'all' keeps disabled and orders pinned first in input order
    const all = filterCommands(COMMANDS, base)
    expect(all.map((c) => c.id)).toEqual([
      'scene.map',
      'audio.music',
      'scene.recenter',
      'audio.mute',
      'debug.publish',
    ])
    expect(all).not.toBe(COMMANDS)

    // 'pinned' category
    const pinned = filterCommands(COMMANDS, { ...base, category: 'pinned' })
    expect(pinned.map((c) => c.id)).toEqual(['scene.map', 'audio.music'])

    // single category
    const audio = filterCommands(COMMANDS, { ...base, category: 'audio' })
    expect(audio.map((c) => c.id)).toEqual(['audio.music', 'audio.mute'])

    // multi-token AND across label + keyword, case-insensitive
    const multi = filterCommands(COMMANDS, { ...base, query: 'CAMERA FOCUS' })
    expect(multi.map((c) => c.id)).toEqual(['scene.recenter'])

    // matches shortcut and description
    expect(filterCommands(COMMANDS, { ...base, query: '⇧ b' }).map((c) => c.id)).toEqual([
      'audio.music',
      'debug.publish',
    ])
    expect(filterCommands(COMMANDS, { ...base, query: 'editor access' }).map((c) => c.id)).toEqual(['debug.publish'])

    // whitespace-only query = no filter
    expect(filterCommands(COMMANDS, { ...base, query: '   \t  ' })).toEqual(all)
  })

  it('setOpen preserves query/category on open and resets on close', () => {
    const dirty = freezeState({
      open: false,
      query: 'mute',
      category: 'audio',
      activeIndex: 3,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })

    expect(setOpen(dirty, true)).toEqual({
      ...dirty,
      open: true,
      activeIndex: 0,
    })

    expect(setOpen({ ...dirty, open: true }, false)).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })
  })

  it('setQuery and setCategory reset activeIndex to 0', () => {
    const state = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 4 })
    expect(setQuery(state, '  abc ')).toEqual({ ...state, query: '  abc ', activeIndex: 0 })
    expect(setCategory(state, 'debug')).toEqual({ ...state, category: 'debug', activeIndex: 0 })
  })

  it('moveSelection wraps, skips disabled, handles out-of-bounds, all-disabled, and empty', () => {
    const list: readonly QuickCommand[] = Object.freeze([
      Object.freeze({ id: '0', label: 'Disabled 0', category: 'scene', disabled: true }),
      Object.freeze({ id: '1', label: 'Enabled 1', category: 'scene' }),
      Object.freeze({ id: '2', label: 'Disabled 2', category: 'scene', disabled: true }),
      Object.freeze({ id: '3', label: 'Enabled 3', category: 'scene' }),
    ])

    const s1 = freezeState({ ...createInitialPaletteState(), activeIndex: 1 })
    expect(moveSelection(s1, 1, list).activeIndex).toBe(3)
    expect(moveSelection({ ...s1, activeIndex: 3 }, 1, list).activeIndex).toBe(1)
    expect(moveSelection(s1, -1, list).activeIndex).toBe(3)
    expect(moveSelection({ ...s1, activeIndex: 3 }, -1, list).activeIndex).toBe(1)

    // out-of-bounds starts
    expect(moveSelection({ ...s1, activeIndex: -1 }, 1, list).activeIndex).toBe(1)
    expect(moveSelection({ ...s1, activeIndex: -1 }, -1, list).activeIndex).toBe(3)
    expect(moveSelection({ ...s1, activeIndex: list.length }, 1, list).activeIndex).toBe(1)
    expect(moveSelection({ ...s1, activeIndex: list.length }, -1, list).activeIndex).toBe(3)

    // all-disabled and empty -> -1
    const allDisabled = Object.freeze([
      Object.freeze({ id: 'd', label: 'D', category: 'debug' as const, disabled: true }),
    ])
    expect(moveSelection(s1, 1, allDisabled).activeIndex).toBe(-1)
    expect(moveSelection(s1, -1, []).activeIndex).toBe(-1)
  })

  it('togglePin adds, removes, and drops oldest when exceeding MAX_PINNED', () => {
    let state = freezeState(createInitialPaletteState({ pinnedIds: ['1', '2', '3', '4', '5'] }))
    const added = togglePin(state, '6')
    expect(added.pinnedIds).toEqual(['2', '3', '4', '5', '6'])
    expect(added.pinnedIds).toHaveLength(MAX_PINNED)

    const removed = togglePin(added, '4')
    expect(removed.pinnedIds).toEqual(['2', '3', '5', '6'])

    const readded = togglePin(removed, '4')
    expect(readded.pinnedIds).toEqual(['2', '3', '5', '6', '4'])
  })

  it('recordExecution moves id to front, dedupes, honors maxRecent, resets UI state, and keeps pins', () => {
    const state = freezeState({
      open: true,
      query: 'map',
      category: 'scene',
      activeIndex: 2,
      pinnedIds: ['scene.map'],
      recentIds: ['a', 'b', 'c'],
    })

    expect(recordExecution(state, 'b')).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['b', 'a', 'c'],
    })

    expect(recordExecution(state, 'd', 2).recentIds).toEqual(['d', 'a'])
  })

  it('keeps frozen inputs unchanged across all functions', () => {
    const initial = freezeState(
      createInitialPaletteState({
        open: true,
        pinnedIds: ['scene.map'],
        recentIds: ['audio.mute'],
      }),
    )
    const snapshot = structuredClone(initial)

    expect(setOpen(initial, false)).not.toBe(initial)
    expect(setQuery(initial, 'x')).not.toBe(initial)
    expect(setCategory(initial, 'audio')).not.toBe(initial)
    expect(moveSelection(initial, 1, COMMANDS)).not.toBe(initial)
    expect(togglePin(initial, 'audio.music')).not.toBe(initial)
    expect(recordExecution(initial, 'scene.recenter')).not.toBe(initial)

    expect(initial).toEqual(snapshot)
  })
})
