export type Mode = "edit" | "play";
export type KeyAction =
  | "toggle-mode"
  | "help"
  | "focus"
  | "search"
  | "view-fit"
  | "view-tablet"
  | "view-phone"
  | "toggle-left"
  | "toggle-right"
  | "favorite"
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
export const bindings = [
  { key: "?", action: "help", title: "Keyboard shortcuts" },
  { key: "Tab", action: "focus", title: "Toggle focus mode from canvas" },
  { key: "[", action: "toggle-left", title: "Toggle Layers" },
  { key: "]", action: "toggle-right", title: "Toggle inspector" },
  { key: "1", action: "view-fit", title: "Fit preview" },
  { key: "2", action: "view-tablet", title: "Tablet preview" },
  { key: "3", action: "view-phone", title: "Phone preview" },
  { key: "`", action: "toggle-mode", title: "Switch Edit and Play" },
] as const;
const keys = new Map<string, KeyAction>(bindings.map((b) => [b.key.toLowerCase(), b.action]));
keys.set("/", "search");
keys.set("f", "favorite");

export function resolveKey(i: KeyInput, mode: Mode, typing: boolean): KeyAction | null {
  const k = i.key.toLowerCase();
  if (i.altKey || i.metaKey || i.ctrlKey || i.repeat) return null;
  if (k === "escape") return mode === "play" ? null : "cancel";
  if (typing || (i.shiftKey && k !== "?")) return null;
  const action = keys.get(k);
  return mode === "play" && action !== "toggle-mode" ? null : (action ?? null);
}
