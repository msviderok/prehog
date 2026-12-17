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
  let pinnedIds = dedupe(options.pinnedIds ?? [])
  if (pinnedIds.length > MAX_PINNED) pinnedIds = pinnedIds.slice(-MAX_PINNED)
  const recentIds = dedupe(options.recentIds ?? []).slice(0, MAX_RECENT)
  return {
    open: options.open ?? false,
    query: '',
    category: 'all',
    activeIndex: 0,
    pinnedIds,
    recentIds,
  }
}

export function filterCommands(
  commands: readonly QuickCommand[],
  state: Pick<PaletteState, 'query' | 'category' | 'pinnedIds' | 'recentIds'>,
): QuickCommand[] {
  const isPinned = (c: QuickCommand) => state.pinnedIds.includes(c.id)
  const byCategory = commands.filter((cmd) => {
    if (state.category === 'all') return true
    if (state.category === 'pinned') return isPinned(cmd)
    return cmd.category === state.category
  })
  const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matched =
    tokens.length === 0
      ? byCategory
      : byCategory.filter((cmd) => {
          const haystack = [cmd.label, cmd.description ?? '', cmd.shortcut ?? '', ...(cmd.keywords ?? [])].map(
            (s) => s.toLowerCase(),
          )
          return tokens.every((t) => haystack.some((h) => h.includes(t)))
        })
  return [...matched.filter(isPinned), ...matched.filter((c) => !isPinned(c))]
}

export function setOpen(state: PaletteState, open: boolean): PaletteState {
  if (open) return { ...state, open: true, activeIndex: 0 }
  return { ...state, open: false, query: '', category: 'all', activeIndex: 0 }
}

export function setQuery(state: PaletteState, query: string): PaletteState {
  return { ...state, query, activeIndex: 0 }
}

export function setCategory(state: PaletteState, category: PaletteCategory): PaletteState {
  return { ...state, category, activeIndex: 0 }
}

export function moveSelection(
  state: PaletteState,
  delta: 1 | -1,
  visibleCommands: readonly QuickCommand[],
): PaletteState {
  const n = visibleCommands.length
  if (!visibleCommands.some((cmd) => !cmd.disabled)) return { ...state, activeIndex: -1 }
  if (state.activeIndex < 0 || state.activeIndex >= n) {
    if (delta === 1) {
      return { ...state, activeIndex: visibleCommands.findIndex((c) => !c.disabled) }
    }
    let last = -1
    for (let j = n - 1; j >= 0; j--) {
      if (!visibleCommands[j]!.disabled) {
        last = j
        break
      }
    }
    return { ...state, activeIndex: last }
  }
  let i = state.activeIndex
  do {
    i = (i + delta + n) % n
  } while (visibleCommands[i]!.disabled)
  return { ...state, activeIndex: i }
}

export function togglePin(state: PaletteState, id: string): PaletteState {
  if (state.pinnedIds.includes(id)) {
    return { ...state, pinnedIds: state.pinnedIds.filter((p) => p !== id) }
  }
  let next = [...state.pinnedIds, id]
  if (next.length > MAX_PINNED) next = next.slice(next.length - MAX_PINNED)
  return { ...state, pinnedIds: next }
}

export function recordExecution(state: PaletteState, id: string, maxRecent: number = MAX_RECENT): PaletteState {
  return {
    ...state,
    open: false,
    query: '',
    category: 'all',
    activeIndex: 0,
    recentIds: [id, ...state.recentIds.filter((r) => r !== id)].slice(0, maxRecent),
  }
}
