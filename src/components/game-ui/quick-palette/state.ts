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

const dedupe = (ids: readonly string[]): string[] => [...new Set(ids)]

export function createInitialPaletteState(
  options: { open?: boolean; pinnedIds?: readonly string[]; recentIds?: readonly string[] } = {},
): PaletteState {
  const pinned = dedupe(options.pinnedIds ?? [])
  return {
    open: options.open ?? false,
    query: '',
    category: 'all',
    activeIndex: 0,
    pinnedIds: pinned.slice(Math.max(0, pinned.length - MAX_PINNED)),
    recentIds: dedupe(options.recentIds ?? []).slice(0, MAX_RECENT),
  }
}

function matchesQuery(cmd: QuickCommand, tokens: readonly string[]): boolean {
  const fields = [cmd.label, cmd.description ?? '', cmd.shortcut ?? '', ...(cmd.keywords ?? [])].map((f) =>
    f.toLowerCase(),
  )
  return tokens.every((t) => fields.some((f) => f.includes(t)))
}

export function filterCommands(
  commands: readonly QuickCommand[],
  state: Pick<PaletteState, 'query' | 'category' | 'pinnedIds' | 'recentIds'>,
): QuickCommand[] {
  const pinned = new Set(state.pinnedIds)
  const q = state.query.trim().toLowerCase()
  const tokens = q ? q.split(/\s+/) : []
  const matched = commands.filter((cmd) => {
    if (state.category === 'pinned' && !pinned.has(cmd.id)) return false
    if (state.category !== 'all' && state.category !== 'pinned' && cmd.category !== state.category) return false
    return matchesQuery(cmd, tokens)
  })
  return [...matched.filter((c) => pinned.has(c.id)), ...matched.filter((c) => !pinned.has(c.id))]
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

export function moveSelection(
  state: PaletteState,
  delta: 1 | -1,
  visibleCommands: readonly QuickCommand[],
): PaletteState {
  const n = visibleCommands.length
  if (!visibleCommands.some((c) => !c.disabled)) return { ...state, activeIndex: -1 }
  let i: number
  if (state.activeIndex < 0 || state.activeIndex >= n) {
    i = delta === 1 ? 0 : n - 1
    while (visibleCommands[i]!.disabled) i = (i + delta + n) % n
    return { ...state, activeIndex: i }
  }
  i = state.activeIndex
  do {
    i = (i + delta + n) % n
  } while (visibleCommands[i]!.disabled)
  return { ...state, activeIndex: i }
}

export function togglePin(state: PaletteState, id: string): PaletteState {
  if (state.pinnedIds.includes(id)) return { ...state, pinnedIds: state.pinnedIds.filter((p) => p !== id) }
  const next = [...state.pinnedIds, id]
  return { ...state, pinnedIds: next.length > MAX_PINNED ? next.slice(next.length - MAX_PINNED) : next }
}

export function recordExecution(state: PaletteState, id: string, maxRecent: number = MAX_RECENT): PaletteState {
  const recentIds = [id, ...state.recentIds.filter((r) => r !== id)].slice(0, Math.max(0, maxRecent))
  return { ...state, recentIds, open: false, query: '', category: 'all', activeIndex: 0 }
}
