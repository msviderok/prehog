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

function dedupe(ids: readonly string[]): string[] {
  return ids.filter((id, index) => ids.indexOf(id) === index)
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

export function filterCommands(
  commands: readonly QuickCommand[],
  state: Pick<PaletteState, 'query' | 'category' | 'pinnedIds' | 'recentIds'>,
): QuickCommand[] {
  const isPinned = (command: QuickCommand) => state.pinnedIds.includes(command.id)
  const byCategory = commands.filter((command) => {
    if (state.category === 'all') return true
    if (state.category === 'pinned') return isPinned(command)
    return command.category === state.category
  })
  const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matched = tokens.length
    ? byCategory.filter((command) => {
        const haystack = [
          command.label,
          command.description ?? '',
          command.shortcut ?? '',
          ...(command.keywords ?? []),
        ].map((entry) => entry.toLowerCase())
        return tokens.every((token) => haystack.some((entry) => entry.includes(token)))
      })
    : byCategory

  return [...matched.filter(isPinned), ...matched.filter((command) => !isPinned(command))]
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
  const count = visibleCommands.length
  const isEnabled = (command: QuickCommand) => !command.disabled
  const firstEnabled = visibleCommands.findIndex(isEnabled)
  if (firstEnabled === -1) return { ...state, activeIndex: -1 }

  let index = state.activeIndex
  if (index < 0 || index >= count) {
    const lastEnabled = () => count - 1 - [...visibleCommands].reverse().findIndex(isEnabled)
    return { ...state, activeIndex: delta === 1 ? firstEnabled : lastEnabled() }
  }

  do {
    index = (index + delta + count) % count
  } while (visibleCommands[index]!.disabled)
  return { ...state, activeIndex: index }
}

export function togglePin(state: PaletteState, id: string): PaletteState {
  if (state.pinnedIds.includes(id)) {
    return { ...state, pinnedIds: state.pinnedIds.filter((pinnedId) => pinnedId !== id) }
  }
  const next = [...state.pinnedIds, id]
  return {
    ...state,
    pinnedIds: next.length > MAX_PINNED ? next.slice(next.length - MAX_PINNED) : next,
  }
}

export function recordExecution(state: PaletteState, id: string, maxRecent = MAX_RECENT): PaletteState {
  return {
    ...setOpen(state, false),
    recentIds: [id, ...state.recentIds.filter((recentId) => recentId !== id)].slice(0, maxRecent),
  }
}
