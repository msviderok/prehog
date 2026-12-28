export type View = "fit" | "desktop" | "tablet" | "phone";
export const viewKey = "prehog.engine.view.v1";
export const devices = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  phone: { width: 390, height: 844 },
} as const;
export function readView(): View {
  try {
    const saved = localStorage.getItem(viewKey);
    if (saved === "desktop" || saved === "tablet" || saved === "phone") return saved;
  } catch {}
  return "fit";
}
export function saveView(view: View) {
  try {
    if (view === "fit") localStorage.removeItem(viewKey);
    else localStorage.setItem(viewKey, view);
  } catch {}
}
export function fitFrame(view: View, available: { width: number; height: number }) {
  if (view === "fit") return { ...available, scale: 1 };
  const { width, height } = devices[view];
  return { width, height, scale: Math.min(1, available.width / width, available.height / height) };
}
