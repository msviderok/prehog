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
  type PaletteState,
} from "./state";

const commands: readonly QuickCommand[] = Object.freeze([
  {
    id: "a",
    label: "Open map",
    category: "scene",
    description: "Explore halls",
    keywords: Object.freeze(["travel"]),
    shortcut: "⇧ M",
  },
  { id: "b", label: "Mute", category: "audio", disabled: true },
  { id: "c", label: "Open camera", category: "scene" },
  { id: "d", label: "Play music", category: "audio" },
  { id: "e", label: "Recenter", category: "scene" },
] as const);
const state: PaletteState = Object.freeze({
  open: true,
  query: " music ",
  category: "audio",
  activeIndex: 3,
  pinnedIds: Object.freeze(["d", "b"]),
  recentIds: Object.freeze(["c", "b", "a"]),
});

describe("palette state", () => {
  it("starts closed with no filters or history", () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    });
  });
  it("deduplicates before keeping the last five pins and first five recents", () => {
    const initial = createInitialPaletteState({
      open: true,
      pinnedIds: Object.freeze(["a", "b", "a", "c", "d", "e", "f", "g"]),
      recentIds: Object.freeze(["x", "y", "x", "1", "2", "3", "4"]),
    });
    expect(initial.open).toBe(true);
    expect(initial.pinnedIds).toEqual(["c", "d", "e", "f", "g"]);
    expect(initial.recentIds).toEqual(["x", "y", "1", "2", "3"]);
  });
  it("partitions in command order, keeping disabled matches and ignoring recents", () => {
    const ids = (category: PaletteState["category"], query = "") =>
      filterCommands(commands, { ...state, category, query }).map((c) => c.id);
    expect(ids("all")).toEqual(["b", "d", "a", "c", "e"]);
    expect(ids("all", "  \t ")).toEqual(ids("all"));
    expect(ids("pinned")).toEqual(["b", "d"]);
    expect(ids("scene")).toEqual(["a", "c", "e"]);
    expect(ids("audio", "map")).toEqual([]);
    expect(ids("pinned", "play")).toEqual(["d"]);
  });
  it("requires every token across label, keyword, shortcut and description", () => {
    const search = (query: string) =>
      filterCommands(commands, { ...state, category: "all", query });
    expect(search(" OpEN   TRav ")).toEqual([commands[0]]);
    expect(search("⇧")).toEqual([commands[0]]);
    expect(search("HaLL")).toEqual([commands[0]]);
    expect(search("travel music")).toEqual([]);
  });
  it("preserves filters on open and clears them on close", () => {
    expect(setOpen({ ...state, open: false }, true)).toEqual({ ...state, activeIndex: 0 });
    expect(setOpen(state, false)).toEqual({
      ...state,
      open: false,
      category: "all",
      query: "",
      activeIndex: 0,
    });
  });
  it("resets selection when either filter changes and preserves raw text", () => {
    expect(setQuery(state, " Map ")).toEqual({ ...state, query: " Map ", activeIndex: 0 });
    expect(setCategory(state, "scene")).toEqual({ ...state, category: "scene", activeIndex: 0 });
  });
  it("wraps and skips disabled items in either direction", () => {
    const move = (activeIndex: number, delta: 1 | -1) =>
      moveSelection({ ...state, activeIndex }, delta, commands).activeIndex;
    expect(move(4, 1)).toBe(0);
    expect(move(0, -1)).toBe(4);
    expect(move(0, 1)).toBe(2);
    expect(move(2, -1)).toBe(0);
  });
  it("starts at the first or last enabled item for invalid indices", () => {
    const visible = Object.freeze([commands[1]!, ...commands, commands[1]!]);
    for (const activeIndex of [-1, visible.length]) {
      expect(moveSelection({ ...state, activeIndex }, 1, visible).activeIndex).toBe(1);
      expect(moveSelection({ ...state, activeIndex }, -1, visible).activeIndex).toBe(5);
    }
  });
  it("handles zero or one enabled command", () => {
    expect(moveSelection(state, 1, []).activeIndex).toBe(-1);
    expect(moveSelection(state, -1, [commands[1]!]).activeIndex).toBe(-1);
    expect(moveSelection({ ...state, activeIndex: 0 }, 1, commands.slice(0, 2)).activeIndex).toBe(
      0,
    );
  });
  it("toggles pins and evicts the oldest on overflow", () => {
    expect(togglePin(state, "a")).toEqual({ ...state, pinnedIds: ["d", "b", "a"] });
    expect(togglePin(state, "d").pinnedIds).toEqual(["b"]);
    expect(togglePin({ ...state, pinnedIds: ["a", "b", "c", "d", "e"] }, "f").pinnedIds).toEqual([
      "b",
      "c",
      "d",
      "e",
      "f",
    ]);
  });
  it("closes and resets after execution, promoting the id once", () => {
    expect(recordExecution(state, "b")).toEqual({
      ...state,
      open: false,
      category: "all",
      query: "",
      activeIndex: 0,
      recentIds: ["b", "c", "a"],
    });
    expect(recordExecution(state, "a", 2).recentIds).toEqual(["a", "c"]);
  });
  it("returns fresh values without changing frozen inputs", () => {
    const before = structuredClone({ state, commands });
    const initial = createInitialPaletteState(state);
    expect(initial.pinnedIds).not.toBe(state.pinnedIds);
    expect(initial.recentIds).not.toBe(state.recentIds);
    expect(filterCommands(commands, createInitialPaletteState())).not.toBe(commands);
    for (const result of [
      initial,
      setOpen(state, true),
      setQuery(state, state.query),
      setCategory(state, state.category),
      moveSelection(state, 1, commands),
      togglePin(state, "c"),
      recordExecution(state, "a"),
    ]) {
      expect(result).not.toBe(state);
    }
    expect({ state, commands }).toEqual(before);
  });
});
