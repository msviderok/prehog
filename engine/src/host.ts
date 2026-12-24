import type { LayoutBackend, LayoutHost } from "../../engine-bridge/layout";
import type { Point, Rect } from "../../engine-bridge/layout-types";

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
  host: LayoutHost;
  backend: LayoutBackend;
  clip(): DOMRect;
  bounds(id: string): DOMRect | null;
  /** Every Player's collision foot box in Scene percent; `me` marks the local Player. */
  players(): readonly { me: boolean; foot: Point; rect: Rect }[];
  ghost(): { src: string; width: number; height: number };
  /** Applies the layout to [data-game-frame] via CSS custom properties on <html>. */
  layout(next: FrameLayout): void;
  /** Leaves engine mode. Never discards the draft. */
  exit(): void;
};

/** The game page owns frame geometry and its custom properties. */
export function layout({ insets, preview, playing }: FrameLayout) {
  const root = document.documentElement;
  // Play leaves room for the outline. Editing uses every pixel.
  const gap = playing ? 12 : 0;
  const w = innerWidth - insets.left - insets.right - gap * 2,
    h = innerHeight - insets.top - insets.bottom - gap * 2;
  const { width, height, scale } = preview ?? { width: w, height: h, scale: 1 };
  const left = insets.left + gap + (w - width * scale) / 2,
    top = insets.top + gap + (h - height * scale) / 2;
  for (const [key, value] of Object.entries({ width, height, left, top }))
    root.style.setProperty("--engine-frame-" + key, value + "px");
  root.style.setProperty("--engine-frame-scale", String(scale));
  root.toggleAttribute("data-engine", true);
  root.toggleAttribute("data-engine-playing", playing);
}
