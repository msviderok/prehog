import { describe, expect, it } from "vite-plus/test";
import {
  MAX_PINNED,
  MAX_RECENT,
  countByCategory,
  createInitialPaletteState,
  filterCommands,
  moveSelection,
  recordExecution,
  setCategory,
  setOpen,
  setQuery,
  togglePin,
  type PaletteState,
  type QuickCommand,
} from "./state";

const CMDS: readonly QuickCommand[] = [
  {
    id: "a",
    label: "Teleport Home",
    category: "scene",
    shortcut: "H",
    keywords: ["spawn"],
    description: "Back to start",
  },
  {
    id: "b",
    label: "Mute Audio",
    category: "audio",
    shortcut: "M",
    keywords: ["sound", "silence"],
  },
  { id: "c", label: "Wave", category: "social", description: "Say hello", disabled: true },
  { id: "d", label: "Toggle Hitboxes", category: "debug", shortcut: "⇧D" },
  { id: "e", label: "Zoom Scene", category: "scene", keywords: ["camera"] },
];

const base = (over: Partial<PaletteState> = {}): PaletteState => ({
  ...createInitialPaletteState(),
  ...over,
});

describe("createInitialPaletteState", () => {
  it("has defaults", () => {
    expect(createInitialPaletteState()).toEqual({
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
      pinnedIds: [],
      recentIds: [],
    });
  });
  it("dedupes and caps pinned (keep last) and recent (keep first)", () => {
    const s = createInitialPaletteState({
      open: true,
      pinnedIds: ["1", "1", "2", "3", "4", "5", "6", "7"],
      recentIds: ["a", "a", "b", "c", "d", "e", "f"],
    });
    expect(s.open).toBe(true);
    expect(s.pinnedIds).toEqual(["3", "4", "5", "6", "7"]);
    expect(s.pinnedIds).toHaveLength(MAX_PINNED);
    expect(s.recentIds).toEqual(["a", "b", "c", "d", "e"]);
    expect(s.recentIds).toHaveLength(MAX_RECENT);
  });
});

describe("filterCommands", () => {
  it("all keeps everything incl. disabled", () => {
    expect(filterCommands(CMDS, base()).map((c) => c.id)).toEqual(["a", "b", "c", "d", "e"]);
  });
  it("category filter", () => {
    expect(filterCommands(CMDS, base({ category: "scene" })).map((c) => c.id)).toEqual(["a", "e"]);
  });
  it("pinned filter", () => {
    expect(
      filterCommands(CMDS, base({ category: "pinned", pinnedIds: ["d", "b"] })).map((c) => c.id),
    ).toEqual(["b", "d"]);
    expect(filterCommands(CMDS, base({ category: "pinned" }))).toEqual([]);
  });
  it("query matches label/description/shortcut/keywords case-insensitively, all tokens", () => {
    const ids = (q: string) => filterCommands(CMDS, base({ query: q })).map((c) => c.id);
    expect(ids("  TELEPORT  ")).toEqual(["a"]);
    expect(ids("start")).toEqual(["a"]);
    expect(ids("⇧d")).toEqual(["d"]);
    expect(ids("silence")).toEqual(["b"]);
    expect(ids("zoom camera")).toEqual(["e"]);
    expect(ids("zoom sound")).toEqual([]);
    expect(ids("hello")).toEqual(["c"]);
  });
  it("orders pinned first, stable within groups", () => {
    expect(filterCommands(CMDS, base({ pinnedIds: ["e", "b"] })).map((c) => c.id)).toEqual([
      "b",
      "e",
      "a",
      "c",
      "d",
    ]);
  });
  it("does not mutate input", () => {
    const copy = [...CMDS];
    filterCommands(CMDS, base({ pinnedIds: ["e"] }));
    expect(CMDS).toEqual(copy);
  });
  it("countByCategory", () => {
    const counts = countByCategory(CMDS, base({ pinnedIds: ["a"] }));
    expect(counts).toEqual({ all: 5, pinned: 1, scene: 2, audio: 1, social: 1, debug: 1 });
  });
});

describe("open/query/category", () => {
  it("opening resets activeIndex, keeps pins/recents", () => {
    const s = setOpen(
      base({ activeIndex: 3, pinnedIds: ["a"], recentIds: ["b"], query: "x" }),
      true,
    );
    expect(s).toMatchObject({
      open: true,
      activeIndex: 0,
      pinnedIds: ["a"],
      recentIds: ["b"],
      query: "x",
    });
  });
  it("closing resets query/category/activeIndex", () => {
    const s = setOpen(
      base({ open: true, query: "x", category: "audio", activeIndex: 2, pinnedIds: ["a"] }),
      false,
    );
    expect(s).toMatchObject({
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
      pinnedIds: ["a"],
    });
  });
  it("setQuery / setCategory reset activeIndex", () => {
    expect(setQuery(base({ activeIndex: 2 }), "hi")).toMatchObject({ query: "hi", activeIndex: 0 });
    expect(setCategory(base({ activeIndex: 2 }), "debug")).toMatchObject({
      category: "debug",
      activeIndex: 0,
    });
  });
});

describe("moveSelection", () => {
  it("steps forward skipping disabled", () => {
    expect(moveSelection(base({ activeIndex: 1 }), 1, CMDS).activeIndex).toBe(3);
  });
  it("steps backward skipping disabled", () => {
    expect(moveSelection(base({ activeIndex: 3 }), -1, CMDS).activeIndex).toBe(1);
  });
  it("wraps around", () => {
    expect(moveSelection(base({ activeIndex: 4 }), 1, CMDS).activeIndex).toBe(0);
    expect(moveSelection(base({ activeIndex: 0 }), -1, CMDS).activeIndex).toBe(4);
  });
  it("out of bounds starts from first/last enabled", () => {
    const list: QuickCommand[] = [
      { id: "x", label: "x", category: "scene", disabled: true },
      { id: "y", label: "y", category: "scene" },
      { id: "z", label: "z", category: "scene" },
      { id: "w", label: "w", category: "scene", disabled: true },
    ];
    expect(moveSelection(base({ activeIndex: -1 }), 1, list).activeIndex).toBe(1);
    expect(moveSelection(base({ activeIndex: 9 }), -1, list).activeIndex).toBe(2);
  });
  it("returns -1 when nothing enabled", () => {
    expect(moveSelection(base(), 1, [CMDS[2]!]).activeIndex).toBe(-1);
    expect(moveSelection(base(), -1, []).activeIndex).toBe(-1);
  });
  it("single enabled item stays put", () => {
    expect(moveSelection(base({ activeIndex: 0 }), 1, [CMDS[0]!]).activeIndex).toBe(0);
  });
});

describe("togglePin", () => {
  it("adds and removes", () => {
    const s1 = togglePin(base(), "a");
    expect(s1.pinnedIds).toEqual(["a"]);
    expect(togglePin(s1, "a").pinnedIds).toEqual([]);
  });
  it("drops oldest beyond MAX_PINNED", () => {
    const s = togglePin(base({ pinnedIds: ["1", "2", "3", "4", "5"] }), "6");
    expect(s.pinnedIds).toEqual(["2", "3", "4", "5", "6"]);
  });
  it("is pure", () => {
    const pinnedIds = ["a"];
    const s = base({ pinnedIds });
    togglePin(s, "b");
    expect(pinnedIds).toEqual(["a"]);
    expect(s.pinnedIds).toEqual(["a"]);
  });
});

describe("recordExecution", () => {
  it("fronts, dedupes, caps and closes", () => {
    const s = recordExecution(
      base({
        open: true,
        query: "q",
        category: "audio",
        activeIndex: 2,
        recentIds: ["b", "a", "c", "d", "e"],
      }),
      "a",
    );
    expect(s).toMatchObject({
      open: false,
      query: "",
      category: "all",
      activeIndex: 0,
      recentIds: ["a", "b", "c", "d", "e"],
    });
  });
  it("respects custom maxRecent", () => {
    expect(recordExecution(base({ recentIds: ["b", "c"] }), "a", 2).recentIds).toEqual(["a", "b"]);
  });
  it("is pure", () => {
    const recentIds = ["b"];
    const s = base({ recentIds });
    recordExecution(s, "a");
    expect(recentIds).toEqual(["b"]);
  });
});
