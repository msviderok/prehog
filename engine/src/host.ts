export type FrameLayout = {
  /** Gap reserved around the game frame, in CSS px of the viewport. */
  readonly insets: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
  /** null = Fit (frame fills the gap). Otherwise the logical device size and the scale that fits it. */
  readonly preview: {
    readonly width: number;
    readonly height: number;
    readonly scale: number;
  } | null;
  readonly playing: boolean;
};

export type EngineHost = {
  scenePath(): string;
  onScene(listener: (path: string) => void): () => void;
  /** Applies the layout to [data-game-frame] via CSS custom properties on <html>. */
  layout(next: FrameLayout): void;
  /** Leaves engine mode. Never discards the draft. */
  exit(): void;
};

/** The game page owns frame geometry and its custom properties. */
export function layout({ insets, preview, playing }: FrameLayout) {
  const root = document.documentElement;
  const w = innerWidth - insets.left - insets.right - 24,
    h = innerHeight - insets.top - insets.bottom - 24;
  const { width, height, scale } = preview ?? { width: w, height: h, scale: 1 };
  const left = insets.left + 12 + (w - width * scale) / 2,
    top = insets.top + 12 + (h - height * scale) / 2;
  for (const [key, value] of Object.entries({ width, height, left, top }))
    root.style.setProperty("--engine-frame-" + key, value + "px");
  root.style.setProperty("--engine-frame-scale", String(scale));
  root.toggleAttribute("data-engine", true);
  root.toggleAttribute("data-engine-playing", playing);
}
