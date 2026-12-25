export type View = "fit" | "tablet" | "phone";
export const devices = {
  tablet: { width: 768, height: 1024 },
  phone: { width: 390, height: 844 },
} as const;
export function fitFrame(view: View, available: { width: number; height: number }) {
  if (view === "fit") return { ...available, scale: 1 };
  const { width, height } = devices[view];
  return { width, height, scale: Math.min(1, available.width / width, available.height / height) };
}
