import { describe, expect, it } from "vite-plus/test";
import {
  createInitialPaletteState,
  filterCommands,
  moveSelection,
  recordExecution,
  setCategory,
  setOpen,
  setQuery,
  togglePin,
  type QuickCommand,
} from "./state";

const commands: readonly QuickCommand[] = Object.freeze([
  Object.freeze({
    id: "a",
    label: "Recenter camera",
    category: "scene",
    keywords: Object.freeze(["focus"]),
  } as const),
  Object.freeze({ id: "b", label: "Toggle markers", category: "scene", disabled: true } as const),
  Object.freeze({
    id: "c",
    label: "Open floor map",
    category: "scene",
    description: "Jump between halls",
  } as const),
  Object.freeze({ id: "d", label: "Mute all sound", category: "audio", shortcut: "⇧ M" } as const),
  Object.freeze({
    id: "e",
    label: "Toggle music",
    category: "audio",
    keywords: Object.freeze(["soundtrack"]),
  } as const),
]);

const pinnedIds = Object.freeze(["e", "b"]);
const recentIds = Object.freeze(["d", "e", "a"]);
const state = Object.freeze({
  ...createInitialPaletteState({ open: true }),
  query: " ToGgLE ",
  category: "audio" as const,
  activeIndex: 2,
  pinnedIds,
  recentIds,
});

describe("createInitialPaletteState", () => {
  it("defaults to a closed, unfiltered palette", () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    });
  });

  it("deduplicates each list before keeping the newest pins and most recent executions", () => {
    const options = Object.freeze({
      open: true,
      pinnedIds: Object.freeze(["a", "b", "a", "c", "d", "e", "f", "g"]),
      recentIds: Object.freeze(["x", "y", "x", "1", "2", "3", "4"]),
    });
    expect(createInitialPaletteState(options)).toMatchObject({
      open: true,
      pinnedIds: ["c", "d", "e", "f", "g"],
      recentIds: ["x", "y", "1", "2", "3"],
    });
  });
});

describe("filterCommands", () => {
  const filters = Object.freeze({ ...state, category: "all" as const, query: " \t " });
  const filteredIds = (query: string) =>
    filterCommands(commands, Object.freeze({ ...filters, query })).map((command) => command.id);

  it("partitions all results by pin status in input order, including disabled rows", () => {
    const result = filterCommands(commands, filters);
    expect(result.map((command) => command.id)).toEqual(["b", "e", "a", "c", "d"]);
    expect(result[0]?.disabled).toBe(true);
    expect(commands.map((command) => command.id)).toEqual(["a", "b", "c", "d", "e"]);
    expect(filterCommands(commands, Object.freeze(createInitialPaletteState()))).not.toBe(commands);
  });

  it("filters by pinned status or a single category", () => {
    expect(filterCommands(commands, Object.freeze({ ...filters, category: "pinned" }))).toEqual([
      commands[1],
      commands[4],
    ]);
    expect(filterCommands(commands, Object.freeze({ ...filters, category: "audio" }))).toEqual([
      commands[4],
      commands[3],
    ]);
    expect(filterCommands(commands, state)).toEqual([commands[4]]);
  });

  it("matches every token case-insensitively across fields", () => {
    expect(filteredIds("  CAMERA \t FoCuS  ")).toEqual(["a"]);
    expect(filteredIds("camera soundtrack")).toEqual([]);
    expect(filteredIds("⇧ M")).toEqual(["d"]);
    expect(filteredIds("jump halls")).toEqual(["c"]);
  });
});

describe("palette filters and open state", () => {
  it("preserves filters on open and resets filters on close", () => {
    expect(setOpen(Object.freeze({ ...state, open: false }), true)).toEqual({
      ...state,
      activeIndex: 0,
    });
    expect(setOpen(state, false)).toEqual({
      ...state,
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
    });
  });

  it("resets the index when changing the category or storing a raw query", () => {
    expect(setCategory(state, "pinned")).toEqual({ ...state, category: "pinned", activeIndex: 0 });
    expect(setQuery(state, "  MuSiC ")).toEqual({ ...state, query: "  MuSiC ", activeIndex: 0 });
  });
});

describe("moveSelection", () => {
  const visible = Object.freeze([
    Object.freeze({ id: "x", label: "Disabled first", category: "scene", disabled: true } as const),
    ...commands,
    Object.freeze({ id: "y", label: "Disabled last", category: "audio", disabled: true } as const),
  ]);

  it.each([
    [5, 1, 1],
    [1, -1, 5],
    [1, 1, 3],
    [3, -1, 1],
    [-1, 1, 1],
    [-1, -1, 5],
    [visible.length, 1, 1],
    [visible.length, -1, 5],
  ] as const)("moves from %i by %i to %i", (activeIndex, delta, expectedIndex) => {
    expect(
      moveSelection(Object.freeze({ ...state, activeIndex }), delta, visible).activeIndex,
    ).toBe(expectedIndex);
  });

  it("returns -1 for empty and all-disabled results", () => {
    expect(moveSelection(state, 1, Object.freeze([])).activeIndex).toBe(-1);
    expect(
      moveSelection(state, -1, Object.freeze(visible.filter((command) => command.disabled)))
        .activeIndex,
    ).toBe(-1);
  });

  it("wraps back to the only enabled row", () => {
    const singleEnabled = Object.freeze(visible.slice(0, 3));
    const selected = Object.freeze({ ...state, activeIndex: 1 });
    expect(moveSelection(selected, 1, singleEnabled).activeIndex).toBe(1);
    expect(moveSelection(selected, -1, singleEnabled).activeIndex).toBe(1);
  });
});

describe("togglePin", () => {
  it("adds and removes pins while preserving the selection", () => {
    expect(togglePin(state, "a")).toEqual({ ...state, pinnedIds: ["e", "b", "a"] });
    expect(togglePin(state, "b")).toEqual({ ...state, pinnedIds: ["e"] });
  });

  it("drops the oldest pin on the sixth pin", () => {
    const full = Object.freeze({ ...state, pinnedIds: Object.freeze(["a", "b", "c", "d", "e"]) });
    expect(togglePin(full, "f").pinnedIds).toEqual(["b", "c", "d", "e", "f"]);
  });
});

describe("recordExecution", () => {
  it("moves the executed command to the front, caps history and resets the palette", () => {
    expect(recordExecution(state, "e", 2)).toEqual({
      ...state,
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
      recentIds: ["e", "d"],
    });
    const full = Object.freeze({ ...state, recentIds: Object.freeze(["a", "b", "c", "d", "e"]) });
    expect(recordExecution(full, "f").recentIds).toEqual(["f", "a", "b", "c", "d"]);
  });
});

it("returns new state and results without mutating frozen inputs", () => {
  const snapshot = structuredClone(state);
  const commandSnapshot = structuredClone(commands);
  const options = Object.freeze({ open: state.open, pinnedIds, recentIds });
  const optionsSnapshot = structuredClone(options);
  const initial = createInitialPaletteState(options);

  expect(initial).not.toBe(options);
  expect(initial.pinnedIds).not.toBe(pinnedIds);
  expect(initial.recentIds).not.toBe(recentIds);
  expect(filterCommands(commands, state)).not.toBe(commands);
  for (const nextState of [
    setOpen(state, true),
    setOpen(state, false),
    setQuery(state, state.query),
    setCategory(state, state.category),
    moveSelection(state, 1, commands),
    togglePin(state, "e"),
    recordExecution(state, "e"),
  ]) {
    expect(nextState).not.toBe(state);
  }
  expect(options).toEqual(optionsSnapshot);
  expect(state).toEqual(snapshot);
  expect(commands).toEqual(commandSnapshot);
});
