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

const FIXTURE: readonly QuickCommand[] = Object.freeze([
  Object.freeze({
    id: 'scene.camera',
    label: 'Recenter camera',
    category: 'scene',
    shortcut: 'C',
    description: 'Snap back to character',
    keywords: Object.freeze(['focus', 'follow']),
  }),
  Object.freeze({
    id: 'scene.map',
    label: 'Open floor map',
    category: 'scene',
    shortcut: 'M',
    description: 'Navigate between halls',
    keywords: Object.freeze(['teleport', 'travel']),
  }),
  Object.freeze({
    id: 'audio.mute',
    label: 'Mute all sound',
    category: 'audio',
    shortcut: '⇧ M',
    description: 'Silence music and voice',
    keywords: Object.freeze(['volume', 'silence']),
  }),
  Object.freeze({
    id: 'audio.music',
    label: 'Toggle ambient music',
    category: 'audio',
    shortcut: '⇧ Z',
    description: 'Start or stop soundtrack',
    keywords: Object.freeze(['bgm', 'soundtrack']),
  }),
  Object.freeze({
    id: 'debug.publish',
    label: 'Publish floor version',
    category: 'debug',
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
  it('createInitialPaletteState() returns the exact default object', () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    })
  })

  it('dedupes and caps pinnedIds (last 5) and recentIds (first 5)', () => {
    const pinned = Object.freeze(['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g'])
    const recent = Object.freeze(['x', 'y', 'x', '1', '2', '3', '4'])
    const state = createInitialPaletteState({ open: true, pinnedIds: pinned, recentIds: recent })

    expect(state.open).toBe(true)
    expect(state.pinnedIds).toEqual(['c', 'd', 'e', 'f', 'g'])
    expect(state.pinnedIds).toHaveLength(MAX_PINNED)
    expect(state.recentIds).toEqual(['x', 'y', '1', '2', '3'])
    expect(state.recentIds).toHaveLength(MAX_RECENT)
  })

  it('filterCommands filters by category, multi-token query, shortcut, description, and orders pinned first stably', () => {
    const base = freezeState(
      createInitialPaletteState({
        pinnedIds: ['audio.music', 'scene.map'],
      }),
    )

    // all: pinned first in input order (scene.map before audio.music), disabled retained
    const all = filterCommands(FIXTURE, base)
    expect(all.map((c) => c.id)).toEqual([
      'scene.map',
      'audio.music',
      'scene.camera',
      'audio.mute',
      'debug.publish',
    ])
    expect(all).not.toBe(FIXTURE)

    // pinned category
    const pinnedOnly = filterCommands(FIXTURE, { ...base, category: 'pinned' })
    expect(pinnedOnly.map((c) => c.id)).toEqual(['scene.map', 'audio.music'])

    // single category
    const audioOnly = filterCommands(FIXTURE, { ...base, category: 'audio' })
    expect(audioOnly.map((c) => c.id)).toEqual(['audio.music', 'audio.mute'])

    // multi-token AND across label + keyword, case-insensitive
    const multiToken = filterCommands(FIXTURE, { ...base, query: 'CAMERA   FoCuS' })
    expect(multiToken.map((c) => c.id)).toEqual(['scene.camera'])

    // matches shortcut
    const byShortcut = filterCommands(FIXTURE, { ...base, query: '⇧ z' })
    expect(byShortcut.map((c) => c.id)).toEqual(['audio.music'])

    // matches description (including disabled)
    const byDesc = filterCommands(FIXTURE, { ...base, query: 'editor access' })
    expect(byDesc.map((c) => c.id)).toEqual(['debug.publish'])

    // whitespace-only query = no filter
    const whitespace = filterCommands(FIXTURE, { ...base, query: '   \t\n  ' })
    expect(whitespace.map((c) => c.id)).toEqual(all.map((c) => c.id))
  })

  it('setOpen(true) keeps query/category and resets activeIndex; setOpen(false) resets query/category/index and keeps pins/recents', () => {
    const populated = freezeState({
      open: false,
      query: 'sound',
      category: 'audio',
      activeIndex: 3,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })

    const opened = setOpen(populated, true)
    expect(opened).toEqual({
      open: true,
      query: 'sound',
      category: 'audio',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })

    const closed = setOpen(freezeState({ ...opened, activeIndex: 2 }), false)
    expect(closed).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })
  })

  it('setQuery and setCategory reset activeIndex to 0 and store raw query', () => {
    const start = freezeState({
      ...createInitialPaletteState({ open: true }),
      activeIndex: 4,
    })

    const withQuery = setQuery(start, '  map ')
    expect(withQuery.query).toBe('  map ')
    expect(withQuery.activeIndex).toBe(0)

    const withCategory = setCategory(start, 'scene')
    expect(withCategory.category).toBe('scene')
    expect(withCategory.activeIndex).toBe(0)
  })

  it('moveSelection wraps, skips disabled in both directions, handles out-of-bounds and empty/all-disabled', () => {
    const s0 = freezeState(createInitialPaletteState({ open: true }))

    // Forward from last enabled (index 3) skips disabled (index 4) and wraps to 0
    const wrapForward = moveSelection(freezeState({ ...s0, activeIndex: 3 }), 1, FIXTURE)
    expect(wrapForward.activeIndex).toBe(0)

    // Backward from 0 skips disabled (index 4) and wraps to 3
    const wrapBackward = moveSelection(freezeState({ ...s0, activeIndex: 0 }), -1, FIXTURE)
    expect(wrapBackward.activeIndex).toBe(3)

    // Out-of-bounds (-1) with +1 -> first enabled (0), with -1 -> last enabled (3)
    expect(moveSelection(freezeState({ ...s0, activeIndex: -1 }), 1, FIXTURE).activeIndex).toBe(0)
    expect(moveSelection(freezeState({ ...s0, activeIndex: -1 }), -1, FIXTURE).activeIndex).toBe(3)

    // Out-of-bounds (n) with +1 -> first enabled (0), with -1 -> last enabled (3)
    expect(moveSelection(freezeState({ ...s0, activeIndex: FIXTURE.length }), 1, FIXTURE).activeIndex).toBe(0)
    expect(moveSelection(freezeState({ ...s0, activeIndex: FIXTURE.length }), -1, FIXTURE).activeIndex).toBe(3)

    // Empty and all-disabled -> -1
    expect(moveSelection(s0, 1, Object.freeze([])).activeIndex).toBe(-1)
    const allDisabled = Object.freeze(FIXTURE.filter((cmd) => cmd.disabled))
    expect(moveSelection(s0, 1, allDisabled).activeIndex).toBe(-1)
    expect(moveSelection(s0, -1, allDisabled).activeIndex).toBe(-1)
  })

  it('togglePin adds, removes, and drops oldest when exceeding MAX_PINNED', () => {
    const s0 = freezeState({
      ...createInitialPaletteState({ pinnedIds: ['1', '2', '3', '4', '5'] }),
      activeIndex: 2,
    })

    // 6th pin drops oldest ('1')
    const s6 = togglePin(s0, '6')
    expect(s6.pinnedIds).toEqual(['2', '3', '4', '5', '6'])
    expect(s6.pinnedIds).toHaveLength(MAX_PINNED)
    expect(s6.activeIndex).toBe(2)

    // Remove existing pin
    const removed = togglePin(freezeState(s6), '3')
    expect(removed.pinnedIds).toEqual(['2', '4', '5', '6'])
    expect(removed.activeIndex).toBe(2)

    // Add back
    const added = togglePin(freezeState(removed), '9')
    expect(added.pinnedIds).toEqual(['2', '4', '5', '6', '9'])
  })

  it('recordExecution moves id to front, dedupes, honours custom maxRecent, closes and resets filters while keeping pins', () => {
    const start = freezeState({
      open: true,
      query: 'mute',
      category: 'audio',
      activeIndex: 2,
      pinnedIds: ['scene.map'],
      recentIds: ['a', 'b', 'c'],
    })

    const next = recordExecution(start, 'b', 3)
    expect(next).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['b', 'a', 'c'],
    })

    const capped = recordExecution(freezeState(next), 'd', 2)
    expect(capped.recentIds).toEqual(['d', 'b'])
  })

  it('all functions are pure and leave frozen inputs untouched', () => {
    const input = freezeState({
      open: true,
      query: 'map',
      category: 'scene',
      activeIndex: 1,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })
    const snapshot = structuredClone({
      ...input,
      pinnedIds: [...input.pinnedIds],
      recentIds: [...input.recentIds],
    })

    const r1 = setOpen(input, false)
    const r2 = setQuery(input, 'new')
    const r3 = setCategory(input, 'audio')
    const r4 = moveSelection(input, 1, FIXTURE)
    const r5 = togglePin(input, 'audio.mute')
    const r6 = recordExecution(input, 'scene.camera')
    const r7 = filterCommands(FIXTURE, input)

    for (const result of [r1, r2, r3, r4, r5, r6]) {
      expect(result).not.toBe(input)
    }
    expect(r7).not.toBe(FIXTURE)
    expect(input).toEqual(snapshot)
  })
})
