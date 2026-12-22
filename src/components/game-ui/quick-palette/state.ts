export type CommandCategory = 'scene' | 'audio' | 'social' | 'debug'
export type PaletteCategory = 'all' | 'pinned' | CommandCategory

export interface QuickCommand {
  readonly id: string
  readonly label: string
  readonly category: CommandCategory
  readonly shortcut?: string
  readonly keywords?: readonly string[]
  readonly description?: string
  readonly disabled?: boolean
}

export interface PaletteState {
  readonly open: boolean
  readonly query: string
  readonly category: PaletteCategory
  readonly activeIndex: number
  readonly pinnedIds: readonly string[]
  readonly recentIds: readonly string[]
}

export const MAX_PINNED = 5
export const MAX_RECENT = 5

export const PALETTE_CATEGORIES: readonly { value: PaletteCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pinned', label: 'Pinned' },
  { value: 'scene', label: 'Scene' },
  { value: 'audio', label: 'Audio' },
  { value: 'social', label: 'Social' },
  { value: 'debug', label: 'Debug' },
]

function dedupe(ids: readonly string[]): string[] {
  return ids.filter((id, i) => ids.indexOf(id) === i)
}

export function createInitialPaletteState(
  options: {
    open?: boolean
    pinnedIds?: readonly string[]
    recentIds?: readonly string[]
  } = {},
): PaletteState {
  return {
    open: options.open ?? false,
    query: '',
    category: 'all',
    activeIndex: 0,
    pinnedIds: dedupe(options.pinnedIds ?? []).slice(-MAX_PINNED),
    recentIds: dedupe(options.recentIds ?? []).slice(0, MAX_RECENT),
  }
}

/** Filters by category and query, then lifts pinned commands to the top in input order. */
export function filterCommands(
  commands: readonly QuickCommand[],
  state: Pick<PaletteState, 'query' | 'category' | 'pinnedIds' | 'recentIds'>,
): QuickCommand[] {
  const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const isPinned = (cmd: QuickCommand) => state.pinnedIds.includes(cmd.id)

  const matched = commands.filter((cmd) => {
    if (state.category === 'pinned' && !isPinned(cmd)) return false
    if (state.category !== 'all' && state.category !== 'pinned' && cmd.category !== state.category) return false

    const haystack = [cmd.label, cmd.description ?? '', cmd.shortcut ?? '', ...(cmd.keywords ?? [])].map((text) =>
      text.toLowerCase(),
    )
    return tokens.every((token) => haystack.some((text) => text.includes(token)))
  })

  return [...matched.filter(isPinned), ...matched.filter((cmd) => !isPinned(cmd))]
}

export function setOpen(state: PaletteState, open: boolean): PaletteState {
  return open
    ? { ...state, open: true, activeIndex: 0 }
    : { ...state, open: false, query: '', category: 'all', activeIndex: 0 }
}

export function setQuery(state: PaletteState, query: string): PaletteState {
  return { ...state, query, activeIndex: 0 }
}

export function setCategory(state: PaletteState, category: PaletteCategory): PaletteState {
  return { ...state, category, activeIndex: 0 }
}

/** Moves the highlight with wrap-around, skipping disabled commands; -1 when nothing is selectable. */
export function moveSelection(
  state: PaletteState,
  delta: 1 | -1,
  visibleCommands: readonly QuickCommand[],
): PaletteState {
  const n = visibleCommands.length
  if (!visibleCommands.some((cmd) => !cmd.disabled)) return { ...state, activeIndex: -1 }

  const outOfBounds = state.activeIndex < 0 || state.activeIndex >= n
  // Out of bounds: start just outside the list so the first step lands on its first/last item.
  let i = outOfBounds ? (delta === 1 ? -1 : n) : state.activeIndex
  do {
    i = (i + delta + n) % n
  } while (visibleCommands[i]?.disabled)
  return { ...state, activeIndex: i }
}

export function togglePin(state: PaletteState, id: string): PaletteState {
  const pinnedIds = state.pinnedIds.includes(id)
    ? state.pinnedIds.filter((pinnedId) => pinnedId !== id)
    : [...state.pinnedIds, id].slice(-MAX_PINNED)
  return { ...state, pinnedIds }
}

export function recordExecution(state: PaletteState, id: string, maxRecent: number = MAX_RECENT): PaletteState {
  return {
    ...setOpen(state, false),
    recentIds: [id, ...state.recentIds.filter((recentId) => recentId !== id)].slice(0, maxRecent),
  }
}
