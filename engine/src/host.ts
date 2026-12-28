import type { LayoutBackend, LayoutHost } from "../../engine-bridge/layout";
import type { CurrentScene, Point, Rect } from "../../engine-bridge/layout-types";

export type FrameLayout = {
  /** Gap reserved around the game frame, in CSS px of the viewport. */
  readonly insets: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
  /** null = the canvas, which fills the gap. Otherwise the game as it is on a screen of this size, and how much smaller. */
  readonly preview: {
    readonly width: number;
    readonly height: number;
    readonly scale: number;
  } | null;
};
/** Where a scene lies on the board, in scene px. */
export type BoardScene = Point & {
  readonly scene: CurrentScene;
  readonly width: number;
  readonly height: number;
};

export type SfxAsset = {
  readonly name: string;
  readonly url: string;
  readonly size: number;
  readonly format: string;
  readonly duration?: number;
  readonly sampleRate?: number;
  readonly channels?: "mono" | "stereo";
  readonly loop?: boolean;
  readonly group?: string;
  readonly usedIn?: readonly string[];
};

/** The parts of the game's own tools. */
export type Tool = "touch" | "void" | "float" | "film" | "go" | "outfit" | "fixes" | "mix";

export type EngineHost = {
  host: LayoutHost;
  backend: LayoutBackend;
  /** Uploaded sound effects for the engine's SFX browser. */
  sounds(): readonly SfxAsset[];
  clip(): DOMRect;
  bounds(id: string): DOMRect | null;
  /** Every Player in the active Scene, with the collision foot box in Scene percent; `me` marks the local Player. */
  players(): readonly { me: boolean; foot: Point; rect: Rect }[];
  /** The local Player, wherever they are. */
  player(): Point & { scene: CurrentScene };
  ghost(): { src: string; width: number; height: number };
  /** All scenes. Empty until the board is drawn. */
  scenes(): readonly BoardScene[];
  /** Makes a scene the one that is edited. The player stays where they are. */
  activate(scene: CurrentScene): void;
  /** Where the player's scene is in the window, if the engine opens over a running game. The canvas starts with that. */
  view(): DOMRect | null;
  /** Where the player's scene is on the canvas. null while the game's own camera is on. */
  camera(at: (Point & { zoom: number }) | null): void;
  /** `dialog` has the whole screen and the keyboard. `prompt` waits for a key next to the player. */
  asking(): "dialog" | "prompt" | null;
  jump(): void;
  /** Stops everything that moves in the game, and lets it go on. */
  freeze(on: boolean): void;
  /** Says for every key that goes down whether it is the game's. The engine gets the others. */
  keys(mine: (event: KeyboardEvent) => boolean): void;
  /** Applies the layout to [data-game-frame] via CSS custom properties on <html>. */
  layout(next: FrameLayout): void;
  /** Which of the game's own tools is open. The game puts it into `<slot name="tool">`. */
  tool(part: Tool | null): void;
  /** What the game shows about itself. The readouts go into `<slot name="readouts">`. */
  show(what: { readonly hitboxes: boolean; readonly readouts: boolean }): void;
  /**
   * Takes the hedgehog's phone out over the canvas, or puts it away. The game answers with a `phone` event on the host
   * element, also when somebody puts it away on the phone itself. `detail` is whether it is out.
   */
  phone(out: boolean): void;
  /** Leaves engine mode. */
  exit(): void;
};

/** The game page owns frame geometry and its custom properties. */
export function layout({ insets, preview }: FrameLayout) {
  const root = document.documentElement;
  const w = innerWidth - insets.left - insets.right,
    h = innerHeight - insets.top - insets.bottom;
  const { width, height, scale } = preview ?? { width: w, height: h, scale: 1 };
  const left = insets.left + (w - width * scale) / 2,
    top = insets.top + (h - height * scale) / 2;
  for (const [key, value] of Object.entries({ width, height, left, top }))
    root.style.setProperty("--engine-frame-" + key, value + "px");
  root.style.setProperty("--engine-frame-scale", String(scale));
  root.toggleAttribute("data-engine", true);
  root.toggleAttribute("data-engine-preview", !!preview);
}
