import { BringToFront, Copy, Eye, EyeOff, Focus, Lock, SendToBack, Trash2 } from "lucide";
import type { EditorCamera } from "./camera";
import type { MenuEntry } from "./components/ui/Controls";
import type { LayoutEditor } from "./layout-editor";

/** What can be done with the selection. The same list on the canvas and in Layers. */
export function objectMenu(e: LayoutEditor, camera: EditorCamera): MenuEntry[] {
  const item = e.selected();
  if (!item) return [];
  const l = e.layers;
  const asset = item.kind === "asset";
  const backdrop = l.assets().filter((a) => a.plane === "backdrop");
  const flag = (name: "hidden" | "locked") => () => {
    for (const id of asset ? [...l.ids()] : [item.id]) l.toggle(id, name);
    e.select(null);
  };
  return [
    { label: "Fit on screen", hint: "F", icon: Focus, run: () => camera.fit(true) },
    ...(asset
      ? [
          {
            label: "Duplicate",
            hint: "⌘D",
            icon: Copy,
            run: () => e.transfer("d", false, camera.gutter(), camera.foot()),
          },
        ]
      : []),
    ...(asset && item.plane === "backdrop" && l.selected().length === 1
      ? [
          {
            label: "Bring to front",
            icon: BringToFront,
            disabled: backdrop.at(-1)?.id === item.id,
            run: () => e.edit({ type: "order", id: item.id, target: backdrop.at(-1)!.id }),
          },
          {
            label: "Send to back",
            icon: SendToBack,
            disabled: backdrop[0]?.id === item.id,
            run: () => e.edit({ type: "order", id: item.id, target: backdrop[0]!.id }),
          },
        ]
      : []),
    "line",
    ...(asset && l.selected().length === 1
      ? [
          {
            label: item.disabled ? "Show in the game" : "Hide in the game",
            icon: item.disabled ? Eye : EyeOff,
            run: () => e.edit({ type: "asset", id: item.id, fields: { disabled: !item.disabled } }),
          },
        ]
      : []),
    { label: "Hide while editing", icon: EyeOff, run: flag("hidden") },
    { label: "Lock", icon: Lock, run: flag("locked") },
    "line",
    { label: "Delete", hint: "⌫", icon: Trash2, danger: true, run: e.remove },
  ];
}
