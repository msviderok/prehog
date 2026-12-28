import { formatForDisplay, type DisplayHotkey } from "@tanstack/hotkeys";
import { bindings } from "./keymap.ts";

export const label = (key: string) => formatForDisplay(key as DisplayHotkey);

export const shortcuts = [
  [
    "Game",
    [
      ["W", "Walk with WASD"],
      ["Space", "Jump"],
      ["Shift+Enter", "Open or close the engine"],
      ...bindings.map(({ key, title }) => [key, title] as const),
    ],
  ],
  [
    "Canvas",
    [
      ["Space", "Move it while dragging"],
      ["+", "Zoom in"],
      ["-", "Zoom out"],
      ["Mod+0", "Actual size"],
      ["F", "Fit the selection or the scene"],
      ["Shift+1", "Fit the height, the scene, the board"],
      ["Shift+2", "Fit the selection"],
      ["Mod+Shift+Enter", "Follow the hog with the camera"],
    ],
  ],
  [
    "Selection",
    [
      ["Shift", "Add with a click or a box"],
      ["Double-click", "Open the settings"],
      ["Mod", "Click through to what is below"],
      ["Mod+A", "Select all"],
      ["F2", "Rename in Scenery"],
      ["Delete", "Remove"],
      ["Escape", "Cancel, close or deselect"],
    ],
  ],
  [
    "Change",
    [
      ["Mod+Z", "Undo"],
      ["Mod+Shift+Z", "Redo"],
      ["ArrowRight", "Move by 1 px"],
      ["Shift+ArrowRight", "Move by one grid step"],
      ["ArrowUp", "Step a number, Shift for ten, Option for a tenth"],
      ["Shift", "Resize freely, rotate in 15° steps"],
      ["Alt", "Resize from the centre, drag a copy"],
      ["Mod", "Move without snapping"],
      ["H", "Draw the object's collision box"],
      ["B", "Draw collision boxes of their own"],
      ["Mod+D", "Duplicate"],
      ["Mod+C", "Copy"],
      ["Mod+X", "Cut"],
      ["Mod+V", "Paste"],
      ["Mod+Shift+V", "Paste in place"],
    ],
  ],
  [
    "Placing an asset",
    [
      ["Alt", "Place more of it"],
      ["Shift", "Replace what is there"],
    ],
  ],
] as const;
export function searchShortcuts(query: string) {
  const terms = query.trim().toLowerCase().split(/\s+/);
  return shortcuts
    .map(([task, entries]) => ({
      task,
      entries: entries.filter(([key, title]) => {
        const text = [task, title, key, label(key)].join(" ").toLowerCase();
        return terms.every((term) => text.includes(term));
      }),
    }))
    .filter((group) => group.entries.length);
}

export function escapeStep(actions: {
  cancel: () => boolean;
  dismiss: () => boolean;
  leaveMode: () => boolean;
  deselect: () => boolean;
}) {
  return actions.cancel() || actions.dismiss() || actions.leaveMode() || actions.deselect();
}
