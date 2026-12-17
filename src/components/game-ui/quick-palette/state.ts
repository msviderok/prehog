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

const dedupe = (ids: readonly string[]) => ids.filter((id, i) => ids.indexOf(id) === i);
export function createInitialPaletteState(
  options: {
    open?: boolean;
    pinnedIds?: readonly string[];
    recentIds?: readonly string[];
  } = {},
): PaletteState {
  const pinnedIds = dedupe(options.pinnedIds ?? []).slice(-MAX_PINNED);
  return {
    open: options.open ?? false,
    query: "",
    category: "all",
    activeIndex: 0,
    pinnedIds,
    recentIds: dedupe(options.recentIds ?? []).slice(0, MAX_RECENT),
  };
}
export function filterCommands(
  commands: readonly QuickCommand[],
  state: Pick<PaletteState, "query" | "category" | "pinnedIds" | "recentIds">,
): QuickCommand[] {
  const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const byCat = commands.filter((c) =>
    state.category === "all"
      ? true
      : state.category === "pinned"
        ? state.pinnedIds.includes(c.id)
        : c.category === state.category,
  );
  const matched = byCat.filter((c) => {
    const hay = [c.label, c.description ?? "", c.shortcut ?? "", ...(c.keywords ?? [])].map((h) =>
      h.toLowerCase(),
    );
    return tokens.every((t) => hay.some((h) => h.includes(t)));
  });
  return [
    ...matched.filter((c) => state.pinnedIds.includes(c.id)),
    ...matched.filter((c) => !state.pinnedIds.includes(c.id)),
  ];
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
  visibleCommands: readonly QuickCommand[],
): PaletteState {
  const n = visibleCommands.length;
  if (!visibleCommands.some((c) => !c.disabled)) return { ...state, activeIndex: -1 };
  let i = state.activeIndex;
  if (i < 0 || i >= n) i = delta === 1 ? n - 1 : 0;
  do {
    i = (i + delta + n) % n;
  } while (visibleCommands[i]!.disabled);
  return { ...state, activeIndex: i };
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
