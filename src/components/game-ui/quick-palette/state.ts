export type CommandCategory = "scene" | "audio" | "social" | "debug";
export type PaletteCategory = "all" | "pinned" | CommandCategory;

export interface QuickCommand {
  readonly id: string;
  readonly label: string;
  readonly category: CommandCategory;
  readonly shortcut?: string;
  readonly keywords?: readonly string[];
  readonly description?: string;
  readonly disabled?: boolean;
}

export interface PaletteState {
  readonly open: boolean;
  readonly query: string;
  readonly category: PaletteCategory;
  readonly activeIndex: number;
  readonly pinnedIds: readonly string[];
  readonly recentIds: readonly string[];
}

export const MAX_PINNED = 5;
export const MAX_RECENT = 5;

function dedupe(ids: readonly string[]) {
  return ids.filter((id, i) => ids.indexOf(id) === i);
}
export function createInitialPaletteState(
  options: {
    open?: boolean;
    pinnedIds?: readonly string[];
    recentIds?: readonly string[];
  } = {},
): PaletteState {
  return {
    open: options.open ?? false,
    query: "",
    category: "all",
    activeIndex: 0,
    pinnedIds: dedupe(options.pinnedIds ?? []).slice(-MAX_PINNED),
    recentIds: dedupe(options.recentIds ?? []).slice(0, MAX_RECENT),
  };
}

export function filterCommands(
  commands: readonly QuickCommand[],
  state: Pick<PaletteState, "query" | "category" | "pinnedIds" | "recentIds">,
): QuickCommand[] {
  const isPinned = (cmd: QuickCommand) => state.pinnedIds.includes(cmd.id);
  const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matched = commands.filter((cmd) => {
    if (
      state.category === "pinned"
        ? !isPinned(cmd)
        : state.category !== "all" && cmd.category !== state.category
    )
      return false;
    if (!tokens.length) return true;
    const fields = [
      cmd.label,
      cmd.description ?? "",
      cmd.shortcut ?? "",
      ...(cmd.keywords ?? []),
    ].map((field) => field.toLowerCase());
    return tokens.every((token) => fields.some((field) => field.includes(token)));
  });
  return [...matched.filter(isPinned), ...matched.filter((cmd) => !isPinned(cmd))];
}

export function setOpen(state: PaletteState, open: boolean): PaletteState {
  return open
    ? { ...state, open, activeIndex: 0 }
    : { ...state, open, query: "", category: "all", activeIndex: 0 };
}
export function setQuery(state: PaletteState, query: string): PaletteState {
  return { ...state, query, activeIndex: 0 };
}
export function setCategory(state: PaletteState, category: PaletteCategory): PaletteState {
  return { ...state, category, activeIndex: 0 };
}
export function moveSelection(
  state: PaletteState,
  delta: 1 | -1,
  visible: readonly QuickCommand[],
): PaletteState {
  const n = visible.length;
  let i = state.activeIndex;
  if (i < 0 || i >= n) i = delta === 1 ? -1 : n;
  for (let step = 0; step < n; step++) {
    i = (i + delta + n) % n;
    if (!visible[i]!.disabled) return { ...state, activeIndex: i };
  }
  return { ...state, activeIndex: -1 };
}
export function togglePin(state: PaletteState, id: string): PaletteState {
  const pinnedIds = state.pinnedIds.includes(id)
    ? state.pinnedIds.filter((p) => p !== id)
    : [...state.pinnedIds, id].slice(-MAX_PINNED);
  return { ...state, pinnedIds };
}
export function recordExecution(
  state: PaletteState,
  id: string,
  maxRecent = MAX_RECENT,
): PaletteState {
  return {
    ...setOpen(state, false),
    recentIds: [id, ...state.recentIds.filter((r) => r !== id)].slice(0, maxRecent),
  };
}
