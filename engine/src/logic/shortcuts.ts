import { formatForDisplay, KeyStateTracker, type DisplayHotkey } from "@tanstack/hotkeys";
import { bindings, type KeyInput } from "./keymap.ts";

export const label = (key: string) => formatForDisplay(key as DisplayHotkey);

export const shortcuts = [
  [
    "Navigation",
    [
      ["Space", "Pan while dragging"],
      ["W", "Pan canvas up"],
      ["A", "Pan canvas left"],
      ["S", "Pan canvas down"],
      ["D", "Pan canvas right"],
      ["Shift+W", "Pan up faster"],
      ["Shift+A", "Pan left faster"],
      ["Shift+S", "Pan down faster"],
      ["Shift+D", "Pan right faster"],
      ["+", "Zoom in"],
      ["-", "Zoom out"],
      ["F", "Fit the selection, or the height of the scene"],
      ["Shift+1", "Fit the height, again for the whole scene"],
      ["Shift+2", "Fit the selection"],
      ["Mod+0", "Actual size"],
    ],
  ],
  [
    "Selection",
    [
      ["Shift", "Extend selection with click or marquee"],
      ["Mod", "Click through overlapping layers"],
      ["Mod+A", "Select all eligible assets"],
      ["F2", "Rename focused layer"],
      ["Delete", "Remove selection"],
    ],
  ],
  [
    "Transformations",
    [
      ["ArrowRight", "Nudge by 1 px with the arrow keys"],
      ["Shift+ArrowRight", "Nudge by one grid step"],
      ["ArrowUp", "Step a number in the inspector. Shift for ten, Option for a tenth"],
      ["Shift", "Free resize or rotate in 15° steps"],
      ["Alt", "Resize from centre or drag a copy"],
      ["H", "Edit collision"],
      ["Mod+D", "Duplicate"],
      ["Mod+C", "Copy"],
      ["Mod+X", "Cut"],
      ["Mod+V", "Paste"],
      ["Mod+Shift+V", "Paste in place"],
    ],
  ],
  [
    "Placement",
    [
      ["Alt", "Keep stamping after drop"],
      ["Shift", "Replace asset on drop"],
      ["Mod", "Bypass snapping while moving or placing"],
    ],
  ],
  [
    "Editor controls",
    [
      ...bindings.map(({ key, title }) => [key, title] as const),
      ["Mod+Z", "Undo"],
      ["Mod+Shift+Z", "Redo"],
      ["Escape", "Cancel, close, leave Play or deselect"],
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

export function focusShortcut(event: KeyInput, navigating: boolean) {
  return (
    event.key === "Tab" &&
    !navigating &&
    !event.shiftKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.repeat
  );
}

export function escapeStep(actions: {
  cancel: () => boolean;
  dismiss: () => boolean;
  leaveMode: () => boolean;
  deselect: () => boolean;
}) {
  return actions.cancel() || actions.dismiss() || actions.leaveMode() || actions.deselect();
}

// The engine bundle owns its own tracker, separate from the game's tracker.
// Drop stale keys even if their keyup never arrives, including across Play.
export function trackKeys(subscribe: () => () => void, keydown: (event: KeyboardEvent) => void) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let unsubscribe: (() => void) | undefined;
  function stop() {
    window.removeEventListener("keydown", keydown, true);
    unsubscribe?.();
    KeyStateTracker.resetInstance();
  }
  function reset() {
    stop();
    unsubscribe = subscribe();
    // Track before the editor consumes gameplay events during window capture.
    window.addEventListener("keydown", keydown, true);
  }
  reset();
  document.addEventListener("visibilitychange", reset, options);
  return {
    reset,
    dispose() {
      controller.abort();
      stop();
    },
  };
}
