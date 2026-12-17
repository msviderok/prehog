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

export const PALETTE_CATEGORIES: readonly PaletteCategory[] = [
  "all",
  "pinned",
  "scene",
  "audio",
  "social",
  "debug",
];

function dedupe(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

export function createInitialPaletteState(options?: {
  open?: boolean;
  pinnedIds?: readonly string[];
  recentIds?: readonly string[];
}): PaletteState {
  const pinned = dedupe(options?.pinnedIds ?? []);
  const recent = dedupe(options?.recentIds ?? []);
  return {
    open: options?.open ?? false,
    query: "",
    category: "all",
    activeIndex: 0,
    pinnedIds: pinned.length > MAX_PINNED ? pinned.slice(pinned.length - MAX_PINNED) : pinned,
    recentIds: recent.slice(0, MAX_RECENT),
  };
}

export function tokenizeQuery(query: string): string[] {
  const trimmed = query.trim().toLowerCase();
  return trimmed === "" ? [] : trimmed.split(/\s+/);
}

export function matchesQuery(command: QuickCommand, tokens: readonly string[]): boolean {
  if (tokens.length === 0) return true;
  const haystacks = [
    command.label,
    command.description ?? "",
    command.shortcut ?? "",
    ...(command.keywords ?? []),
  ].map((s) => s.toLowerCase());
  return tokens.every((token) => haystacks.some((h) => h.includes(token)));
}

export function matchesCategory(
  command: QuickCommand,
  category: PaletteCategory,
  pinnedIds: readonly string[],
): boolean {
  if (category === "all") return true;
  if (category === "pinned") return pinnedIds.includes(command.id);
  return command.category === category;
}

export function filterCommands(
  commands: readonly QuickCommand[],
  state: Pick<PaletteState, "query" | "category" | "pinnedIds" | "recentIds">,
): QuickCommand[] {
  const tokens = tokenizeQuery(state.query);
  const matched = commands.filter(
    (cmd) => matchesCategory(cmd, state.category, state.pinnedIds) && matchesQuery(cmd, tokens),
  );
  const pinned = matched.filter((cmd) => state.pinnedIds.includes(cmd.id));
  const rest = matched.filter((cmd) => !state.pinnedIds.includes(cmd.id));
  return [...pinned, ...rest];
}

/** Counts per tab for the current query (category filter ignored). */
export function countByCategory(
  commands: readonly QuickCommand[],
  state: Pick<PaletteState, "query" | "pinnedIds" | "recentIds">,
): Record<PaletteCategory, number> {
  const counts = {} as Record<PaletteCategory, number>;
  for (const category of PALETTE_CATEGORIES) {
    counts[category] = filterCommands(commands, { ...state, category }).length;
  }
  return counts;
}

export function setOpen(state: PaletteState, open: boolean): PaletteState {
  if (open) return { ...state, open: true, activeIndex: 0 };
  return { ...state, open: false, query: "", category: "all", activeIndex: 0 };
}

export function setQuery(state: PaletteState, query: string): PaletteState {
  return { ...state, query, activeIndex: 0 };
}

export function setCategory(state: PaletteState, category: PaletteCategory): PaletteState {
  return { ...state, category, activeIndex: 0 };
}

const isEnabled = (cmd: QuickCommand | undefined): boolean => cmd !== undefined && !cmd.disabled;

export function moveSelection(
  state: PaletteState,
  delta: 1 | -1,
  visibleCommands: readonly QuickCommand[],
): PaletteState {
  const len = visibleCommands.length;
  if (!visibleCommands.some((cmd) => !cmd.disabled)) return { ...state, activeIndex: -1 };

  const outOfBounds = state.activeIndex < 0 || state.activeIndex >= len;
  if (outOfBounds) {
    const start = delta === 1 ? 0 : len - 1;
    for (let i = 0; i < len; i++) {
      const idx = (start + delta * i + len) % len;
      if (isEnabled(visibleCommands[idx])) return { ...state, activeIndex: idx };
    }
  }

  for (let step = 1; step <= len; step++) {
    const idx = (((state.activeIndex + delta * step) % len) + len) % len;
    if (isEnabled(visibleCommands[idx])) return { ...state, activeIndex: idx };
  }
  return { ...state, activeIndex: -1 };
}

export function togglePin(state: PaletteState, id: string): PaletteState {
  if (state.pinnedIds.includes(id)) {
    return { ...state, pinnedIds: state.pinnedIds.filter((p) => p !== id) };
  }
  const next = [...state.pinnedIds, id];
  return {
    ...state,
    pinnedIds: next.length > MAX_PINNED ? next.slice(next.length - MAX_PINNED) : next,
  };
}

export function recordExecution(
  state: PaletteState,
  id: string,
  maxRecent: number = MAX_RECENT,
): PaletteState {
  const recentIds = [id, ...state.recentIds.filter((r) => r !== id)].slice(
    0,
    Math.max(0, maxRecent),
  );
  return { ...state, recentIds, open: false, query: "", category: "all", activeIndex: 0 };
}
