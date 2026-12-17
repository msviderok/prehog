import { describe, expect, it } from "vite-plus/test";
import {
  createInitialPaletteState,
  filterCommands,
  setOpen,
  setQuery,
  setCategory,
  moveSelection,
  togglePin,
  recordExecution,
  type QuickCommand,
  type PaletteCategory,
} from "./state";
const commands = Object.freeze([
  {
    id: "a",
    category: "scene",
    label: "Open map",
    keywords: Object.freeze(["travel"]),
    shortcut: "Z",
    description: "Find halls",
  },
  { id: "b", category: "audio", label: "Mute", disabled: true },
  { id: "c", category: "scene", label: "Open doors" },
  { id: "d", category: "audio", label: "Music" },
  { id: "e", category: "scene", label: "Camera" },
] as const satisfies readonly QuickCommand[]);
const state = Object.freeze({
  ...createInitialPaletteState(),
  open: true,
  activeIndex: 2,
  query: "map",
  category: "scene" as const,
  pinnedIds: Object.freeze(["d", "b"]),
  recentIds: Object.freeze(["e", "a", "c"]),
});
describe("palette state", () => {
  it("starts closed", () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      activeIndex: 0,
      query: "",
      category: "all",
      pinnedIds: [],
      recentIds: [],
    });
  });
  it("deduplicates before applying opposite caps", () => {
    expect(
      createInitialPaletteState({
        pinnedIds: Object.freeze(["a", "b", "a", "c", "d", "e", "f", "g"]),
        recentIds: Object.freeze(["x", "y", "x", "1", "2", "3", "4"]),
      }),
    ).toMatchObject({ pinnedIds: ["c", "d", "e", "f", "g"], recentIds: ["x", "y", "1", "2", "3"] });
  });
  it("partitions stably and requires every search token across fields", () => {
    const ids = (query = "", category: PaletteCategory = "all") =>
      filterCommands(commands, { ...state, query, category }).map((c) => c.id);
    expect(ids()).toEqual(["b", "d", "a", "c", "e"]);
    expect(ids("  ")).toEqual(ids());
    expect(ids("", "pinned")).toEqual(["b", "d"]);
    expect(ids("", "scene")).toEqual(["a", "c", "e"]);
    expect(ids(" OPEN   traV ")).toEqual(["a"]);
    expect(ids("open music")).toEqual([]);
    expect(ids("z")).toEqual(["a"]);
    expect(ids("HALL")).toEqual(["a"]);
  });
  it("resets filters only on close", () => {
    expect(setOpen(state, true)).toEqual({ ...state, activeIndex: 0 });
    expect(setOpen(state, false)).toEqual({
      ...state,
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
    });
  });
  it("resets selection on either filter change", () => {
    expect(setQuery(state, " raw ")).toEqual({ ...state, query: " raw ", activeIndex: 0 });
    expect(setCategory(state, "audio")).toEqual({ ...state, category: "audio", activeIndex: 0 });
  });
  it("wraps and skips disabled rows", () => {
    const move = (activeIndex: number, delta: 1 | -1, list: readonly QuickCommand[] = commands) =>
      moveSelection({ ...state, activeIndex }, delta, list).activeIndex;
    expect(move(0, -1)).toBe(4);
    expect(move(4, 1)).toBe(0);
    expect(move(0, 1)).toBe(2);
    expect(move(2, -1)).toBe(0);
    for (const i of [-1, 5]) {
      expect(move(i, 1)).toBe(0);
      expect(move(i, -1)).toBe(4);
    }
    expect(move(0, 1, [commands[1]])).toBe(-1);
    expect(move(0, -1, [])).toBe(-1);
  });
  it("toggles pins and evicts the oldest", () => {
    expect(togglePin(state, "a")).toEqual({ ...state, pinnedIds: ["d", "b", "a"] });
    expect(togglePin(state, "b").pinnedIds).toEqual(["d"]);
    expect(
      togglePin({ ...state, pinnedIds: Object.freeze(["a", "b", "c", "d", "e"]) }, "f").pinnedIds,
    ).toEqual(["b", "c", "d", "e", "f"]);
  });
  it("records unique recent commands and closes", () => {
    expect(recordExecution(state, "a", 2)).toEqual({
      ...state,
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
      recentIds: ["a", "e"],
    });
  });
  it("returns fresh values without changing frozen inputs", () => {
    const snapshot = structuredClone({ state, commands });
    for (const result of [
      createInitialPaletteState(state),
      setOpen(state, true),
      setQuery(state, ""),
      setCategory(state, "all"),
      moveSelection(state, 1, commands),
      togglePin(state, "a"),
      recordExecution(state, "a"),
    ])
      expect(result).not.toBe(state);
    expect(filterCommands(commands, state)).not.toBe(commands);
    expect({ state, commands }).toEqual(snapshot);
  });
});
