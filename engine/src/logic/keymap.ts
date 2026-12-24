export type Mode = "edit" | "play";
export type KeyAction =
  | "toggle-mode"
  | "help"
  | "focus"
  | "search"
  | "assets"
  | "view-fit"
  | "view-tablet"
  | "view-phone"
  | "toggle-left"
  | "toggle-right";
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
  { key: "`", action: "toggle-mode", title: "Switch Edit and Play" },
  { key: "/", action: "search", title: "Search layers" },
  { key: "I", action: "assets", title: "Toggle Assets" },
  { key: "[", action: "toggle-left", title: "Toggle Layers" },
  { key: "]", action: "toggle-right", title: "Toggle inspector" },
  { key: "Tab", action: "focus", title: "Hide everything but the canvas" },
  { key: "1", action: "view-fit", title: "Desktop screen" },
  { key: "2", action: "view-tablet", title: "Tablet screen" },
  { key: "3", action: "view-phone", title: "Phone screen" },
  { key: "?", action: "help", title: "Keyboard shortcuts" },
] as const;
const keys = new Map<string, KeyAction>(bindings.map((b) => [b.key.toLowerCase(), b.action]));

export function resolveKey(i: KeyInput, mode: Mode, typing: boolean): KeyAction | null {
  const k = i.key.toLowerCase();
  if (i.altKey || i.metaKey || i.ctrlKey || i.repeat) return null;
  if (typing || (i.shiftKey && k !== "?")) return null;
  const action = keys.get(k);
  return mode === "play" && action !== "toggle-mode" ? null : (action ?? null);
}
