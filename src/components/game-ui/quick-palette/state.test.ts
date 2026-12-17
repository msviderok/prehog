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

const commands = Object.freeze([
  { id: "a", label: "Open map", category: "scene", keywords: Object.freeze(["travel"]) },
  { id: "b", label: "Publish map", category: "scene", disabled: true },
  {
    id: "c",
    label: "Mute sound",
    category: "audio",
    shortcut: "⇧ M",
    description: "Silence clicks",
  },
  { id: "d", label: "Move camera", category: "scene" },
  { id: "e", label: "Play music", category: "audio" },
] satisfies QuickCommand[]);
const ids = (items: readonly QuickCommand[]) => items.map(({ id }) => id);
const initial = Object.freeze(createInitialPaletteState());
const state = Object.freeze({
  ...createInitialPaletteState({
    open: true,
    pinnedIds: Object.freeze(["c", "b"]),
    recentIds: Object.freeze(["d", "c", "a"]),
  }),
  query: " map ",
  category: "scene" as const,
  activeIndex: 2,
});
Object.freeze(state.pinnedIds);
Object.freeze(state.recentIds);

describe("quick palette state", () => {
  it("creates the default state", () => {
    expect(initial).toEqual({
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    });
  });

  it("deduplicates and caps initial history", () => {
    const result = createInitialPaletteState({
      pinnedIds: Object.freeze(["a", "b", "a", "c", "d", "e", "f", "g"]),
      recentIds: Object.freeze(["x", "y", "x", "1", "2", "3", "4"]),
    });
    expect(result.pinnedIds).toEqual(["c", "d", "e", "f", "g"]);
    expect(result.recentIds).toEqual(["x", "y", "1", "2", "3"]);
  });

  it("filters categories and keeps disabled commands in pinned-first input order", () => {
    const all = setCategory(setQuery(state, "   "), "all");
    expect(ids(filterCommands(commands, all))).toEqual(["b", "c", "a", "d", "e"]);
    expect(ids(filterCommands(commands, setCategory(all, "pinned")))).toEqual(["b", "c"]);
    expect(ids(filterCommands(commands, setCategory(all, "audio")))).toEqual(["c", "e"]);
    expect(ids(commands)).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("matches every token across labels, keywords, descriptions and shortcuts", () => {
    expect(ids(filterCommands(commands, setQuery(initial, "  OPEN  trAVel  ")))).toEqual(["a"]);
    expect(ids(filterCommands(commands, setQuery(initial, "⇧ SILENCE")))).toEqual(["c"]);
    expect(filterCommands(commands, setQuery(initial, "open silence"))).toEqual([]);
  });

  it("preserves filters when opening and resets them when closing", () => {
    expect(setOpen(state, true)).toEqual({ ...state, activeIndex: 0 });
    expect(setOpen(state, false)).toEqual({
      ...state,
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
    });
  });

  it("resets selection when changing a filter and stores raw queries", () => {
    expect(setQuery(state, "  sound ")).toEqual({ ...state, query: "  sound ", activeIndex: 0 });
    expect(setCategory(state, "audio")).toEqual({ ...state, category: "audio", activeIndex: 0 });
  });

  it("wraps and skips disabled rows in both directions", () => {
    const at = (activeIndex: number) => ({ ...state, activeIndex });
    expect(moveSelection(at(4), 1, commands).activeIndex).toBe(0);
    expect(moveSelection(at(0), -1, commands).activeIndex).toBe(4);
    expect(moveSelection(at(0), 1, commands).activeIndex).toBe(2);
    expect(moveSelection(at(2), -1, commands).activeIndex).toBe(0);
    expect(moveSelection(at(-1), 1, commands).activeIndex).toBe(0);
    expect(moveSelection(at(commands.length), -1, commands).activeIndex).toBe(4);
    expect(
      moveSelection(
        state,
        1,
        commands.filter((command) => "disabled" in command),
      ).activeIndex,
    ).toBe(-1);
    expect(moveSelection(state, -1, []).activeIndex).toBe(-1);
  });

  it("adds and removes pins and evicts the oldest at capacity", () => {
    expect(togglePin(state, "a")).toEqual({ ...state, pinnedIds: ["c", "b", "a"] });
    expect(togglePin(state, "c").pinnedIds).toEqual(["b"]);
    const full = createInitialPaletteState({ pinnedIds: ["a", "b", "c", "d", "e"] });
    expect(togglePin(full, "f").pinnedIds).toEqual(["b", "c", "d", "e", "f"]);
  });

  it("moves execution to the front, caps recents and closes the palette", () => {
    expect(recordExecution(state, "c").recentIds).toEqual(["c", "d", "a"]);
    expect(recordExecution(state, "c", 2)).toEqual({
      ...state,
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
      recentIds: ["c", "d"],
    });
  });

  it("returns fresh results and preserves frozen inputs", () => {
    const snapshot = structuredClone(state);
    const commandSnapshot = structuredClone(commands);
    const options = Object.freeze({
      open: state.open,
      pinnedIds: state.pinnedIds,
      recentIds: state.recentIds,
    });
    const created = createInitialPaletteState(options);
    expect(created).not.toBe(options);
    expect(created.pinnedIds).not.toBe(options.pinnedIds);
    expect(created.recentIds).not.toBe(options.recentIds);
    expect(filterCommands(commands, initial)).not.toBe(commands);
    for (const result of [
      setOpen(state, state.open),
      setQuery(state, state.query),
      setCategory(state, state.category),
      moveSelection(state, 1, commands),
      togglePin(state, "c"),
      recordExecution(state, "d"),
    ]) {
      expect(result).not.toBe(state);
    }
    expect(state).toEqual(snapshot);
    expect(commands).toEqual(commandSnapshot);
  });
});
