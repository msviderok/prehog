export type KeyAction =
  | "pause"
  | "walk"
  | "help"
  | "view-fit"
  | "view-desktop"
  | "view-tablet"
  | "view-phone"
  | "sidebar"
  | "phone"
  | "search";
export type KeyInput = {
  key: string;
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  repeat: boolean;
};
export const bindings = [
  { key: "F8", action: "pause", title: "Pause the game" },
  { key: "`", action: "walk", title: "WASD: walk or move the canvas" },
  { key: "1", action: "view-fit", title: "Board" },
  { key: "2", action: "view-desktop", title: "Desktop" },
  { key: "3", action: "view-tablet", title: "Tablet" },
  { key: "4", action: "view-phone", title: "Phone" },
  { key: "]", action: "sidebar", title: "Open or close the panel" },
  { key: "P", action: "phone", title: "Hedgehog's phone" },
  { key: "?", action: "help", title: "Shortcuts" },
  { key: "/", action: "search", title: "Focus search" },
] as const;
const keys = new Map<string, KeyAction>(bindings.map((b) => [b.key.toLowerCase(), b.action]));
const edit = ["h", "b", "f", "+", "=", "-", "delete", "backspace"];
const walk = ["KeyW", "KeyA", "KeyS", "KeyD"];
const arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

export function resolveKey(i: KeyInput): KeyAction | null {
  const k = i.key.toLowerCase();
  if (i.altKey || i.metaKey || i.ctrlKey || i.repeat || (i.shiftKey && k !== "?")) return null;
  return keys.get(k) ?? null;
}

/** The game runs while it is edited, so every key belongs to one of the two. This says which are the engine's. */
export function engineKey(
  i: KeyInput,
  now: {
    /** A dialog of the game has the keyboard. */
    dialog: boolean;
    /** The game is shown as it is on a phone or a tablet. */
    preview: boolean;
    walking: boolean;
    /** Something the arrows can move. */
    movable: boolean;
    /** Something Escape can close or leave. */
    leavable: boolean;
  },
) {
  if (i.key === "F8") return true;
  if (now.dialog) return false;
  if (i.metaKey || i.ctrlKey || i.altKey) return true;
  const k = i.key.toLowerCase();
  if (keys.has(k)) return true;
  if (k === "escape") return now.leavable;
  if (now.preview) return false;
  if (walk.includes(i.code)) return !now.walking;
  if (arrows.includes(i.key)) return now.movable;
  if (i.shiftKey && ["Digit1", "Digit2"].includes(i.code)) return true;
  return i.code === "Space" || edit.includes(k);
}
