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
    id: 'scene.recenter',
    label: 'Recenter camera',
    category: 'scene',
    shortcut: 'C',
    description: 'Snap view back to player',
    keywords: Object.freeze(['focus', 'follow']),
  }),
  Object.freeze({
    id: 'scene.map',
    label: 'Open floor map',
    category: 'scene',
    shortcut: 'M',
    description: 'Jump between halls',
    keywords: Object.freeze(['navigate', 'teleport']),
  }),
  Object.freeze({
    id: 'audio.mute',
    label: 'Mute all sound',
    category: 'audio',
    shortcut: '⇧ M',
    description: 'Silence music and clicks',
    keywords: Object.freeze(['volume', 'quiet']),
  }),
  Object.freeze({
    id: 'audio.music',
    label: 'Toggle music',
    category: 'audio',
    shortcut: '⇧ B',
    description: 'Start or stop soundtrack',
    keywords: Object.freeze(['bgm', 'ambient']),
  }),
  Object.freeze({
    id: 'scene.publish',
    label: 'Publish floor',
    category: 'scene',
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

  it('filterCommands filters by category, multi-token query across fields, keeps disabled, and pins first stably', () => {
    const base = freezeState(
      createInitialPaletteState({
        pinnedIds: ['audio.music', 'scene.map'],
        recentIds: ['audio.mute'],
      }),
    )

    const all = filterCommands(FIXTURE, base)
    expect(all).not.toBe(FIXTURE)
    // Pinned first in INPUT order (scene.map before audio.music), then unpinned in input order
    expect(all.map((c) => c.id)).toEqual([
      'scene.map',
      'audio.music',
      'scene.recenter',
      'audio.mute',
      'scene.publish',
    ])

    // Disabled retained
    expect(all.some((c) => c.id === 'scene.publish' && c.disabled)).toBe(true)

    // Pinned category
    expect(filterCommands(FIXTURE, { ...base, category: 'pinned' }).map((c) => c.id)).toEqual([
      'scene.map',
      'audio.music',
    ])

    // Single category
    expect(filterCommands(FIXTURE, { ...base, category: 'audio' }).map((c) => c.id)).toEqual([
      'audio.music',
      'audio.mute',
    ])

    // Multi-token AND across fields (label + keyword) & case-insensitive
    expect(filterCommands(FIXTURE, { ...base, query: 'CAMERA   FOLLOW' }).map((c) => c.id)).toEqual([
      'scene.recenter',
    ])

    // Matches shortcut
    expect(filterCommands(FIXTURE, { ...base, query: '⇧' }).map((c) => c.id)).toEqual([
      'audio.music',
      'audio.mute',
      'scene.publish',
    ])

    // Matches description
    expect(filterCommands(FIXTURE, { ...base, query: 'editor' }).map((c) => c.id)).toEqual([
      'scene.publish',
    ])

    // Whitespace-only query = no filtering
    expect(filterCommands(FIXTURE, { ...base, query: '   \t  ' }).map((c) => c.id)).toEqual(
      all.map((c) => c.id),
    )
  })

  it('setOpen preserves query/category on open and resets them on close while keeping pinned/recent', () => {
    const dirty = freezeState({
      open: false,
      query: 'map',
      category: 'scene',
      activeIndex: 3,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })

    const opened = setOpen(dirty, true)
    expect(opened).toEqual({
      open: true,
      query: 'map',
      category: 'scene',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    })

    const closed = setOpen(freezeState(opened), false)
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
    const state = freezeState({
      ...createInitialPaletteState({ open: true }),
      activeIndex: 4,
    })

    const queried = setQuery(state, '  map ')
    expect(queried.query).toBe('  map ')
    expect(queried.activeIndex).toBe(0)

    const categorized = setCategory(state, 'audio')
    expect(categorized.category).toBe('audio')
    expect(categorized.activeIndex).toBe(0)
  })

  it('moveSelection wraps, skips disabled, handles out-of-bounds, all-disabled, and empty lists', () => {
    const enabled = FIXTURE.slice(0, 2)
    // Index 4 is disabled
    const stateAt3 = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 3 })
    expect(moveSelection(stateAt3, 1, FIXTURE).activeIndex).toBe(0)

    const stateAt0 = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: 0 })
    expect(moveSelection(stateAt0, -1, FIXTURE).activeIndex).toBe(3)

    // Out of bounds start (-1 and n)
    const stateNeg = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: -1 })
    expect(moveSelection(stateNeg, 1, FIXTURE).activeIndex).toBe(0)
    expect(moveSelection(stateNeg, -1, FIXTURE).activeIndex).toBe(3)

    const stateOob = freezeState({ ...createInitialPaletteState({ open: true }), activeIndex: FIXTURE.length })
    expect(moveSelection(stateOob, 1, FIXTURE).activeIndex).toBe(0)
    expect(moveSelection(stateOob, -1, FIXTURE).activeIndex).toBe(3)

    // All disabled and empty -> -1
    const onlyDisabled = Object.freeze(FIXTURE.filter((cmd) => cmd.disabled))
    expect(moveSelection(stateAt0, 1, onlyDisabled).activeIndex).toBe(-1)
    expect(moveSelection(stateAt0, -1, onlyDisabled).activeIndex).toBe(-1)
    expect(moveSelection(stateAt0, 1, Object.freeze([])).activeIndex).toBe(-1)

    // Single enabled item lands back on itself
    const single = Object.freeze(enabled.slice(0, 1))
    expect(moveSelection(stateAt0, 1, single).activeIndex).toBe(0)
    expect(moveSelection(stateAt0, -1, single).activeIndex).toBe(0)
  })

  it('togglePin adds, removes, drops oldest on 6th pin, and leaves activeIndex unchanged', () => {
    const s0 = freezeState({
      ...createInitialPaletteState({ open: true, pinnedIds: ['1', '2', '3', '4', '5'] }),
      activeIndex: 2,
    })

    const added = togglePin(s0, '6')
    expect(added.pinnedIds).toEqual(['2', '3', '4', '5', '6'])
    expect(added.pinnedIds).toHaveLength(MAX_PINNED)
    expect(added.activeIndex).toBe(2)

    const removed = togglePin(freezeState(added), '4')
    expect(removed.pinnedIds).toEqual(['2', '3', '5', '6'])
    expect(removed.activeIndex).toBe(2)

    const reAdded = togglePin(freezeState(removed), '9')
    expect(reAdded.pinnedIds).toEqual(['2', '3', '5', '6', '9'])
  })

  it('recordExecution moves id to front, dedupes, honors maxRecent, resets modal state, and keeps pins', () => {
    const state = freezeState({
      open: true,
      query: 'sound',
      category: 'audio',
      activeIndex: 2,
      pinnedIds: ['scene.map'],
      recentIds: ['a', 'b', 'c', 'd', 'e'],
    })

    const executed = recordExecution(state, 'c')
    expect(executed).toEqual({
      open: false,
      query: '',
      category: 'all',
      activeIndex: 0,
      pinnedIds: ['scene.map'],
      recentIds: ['c', 'a', 'b', 'd', 'e'],
    })

    const capped = recordExecution(state, 'z', 3)
    expect(capped.recentIds).toEqual(['z', 'a', 'b'])
  })

  it('keeps all state functions pure on frozen inputs', () => {
    const snapshot: PaletteState = {
      open: true,
      query: 'map',
      category: 'scene',
      activeIndex: 1,
      pinnedIds: ['scene.map'],
      recentIds: ['audio.mute'],
    }
    const frozen = freezeState(snapshot)

    expect(setOpen(frozen, false)).not.toBe(frozen)
    expect(setQuery(frozen, 'new')).not.toBe(frozen)
    expect(setCategory(frozen, 'audio')).not.toBe(frozen)
    expect(moveSelection(frozen, 1, FIXTURE)).not.toBe(frozen)
    expect(togglePin(frozen, 'audio.music')).not.toBe(frozen)
    expect(recordExecution(frozen, 'scene.recenter')).not.toBe(frozen)
    expect(filterCommands(FIXTURE, frozen)).not.toBe(FIXTURE)

    expect(frozen).toEqual(snapshot)
  })
})
