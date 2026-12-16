export type Mode = "edit" | "play";
export type KeyAction =
  | "toggle-mode"
  | "search"
  | "undo"
  | "redo"
  | "publish"
  | "view-fit"
  | "view-tablet"
  | "view-phone"
  | "toggle-left"
  | "toggle-right"
  | "favorite"
  | "compare-start"
  | "cancel";
export type KeyInput = {
  key: string;
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  repeat: boolean;
};
const keys: Record<string, KeyAction> = {
  "/": "search",
  "[": "toggle-left",
  "]": "toggle-right",
  "1": "view-fit",
  "2": "view-tablet",
  "3": "view-phone",
  f: "favorite",
  c: "compare-start",
};
export function resolveKey(i: KeyInput, mode: Mode, typing: boolean): KeyAction | null {
  const k = i.key.toLowerCase();
  if (k === "`") return i.repeat ? null : "toggle-mode";
  if (mode === "play" || i.altKey) return null;
  if (i.metaKey || i.ctrlKey)
    return k === "z" ? (i.shiftKey ? "redo" : "undo") : k === "enter" ? "publish" : null;
  if (k === "escape") return "cancel";
  return typing || i.repeat ? null : (keys[k] ?? null);
}
