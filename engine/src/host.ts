import type { LayoutBackend, LayoutHost } from "../../engine-bridge/layout";
import type { CurrentScene, Point, Rect } from "../../engine-bridge/layout-types";
import type {
  ShadowSettings,
  TouchPhysics,
  WorldSettings,
} from "../../engine-bridge/world-settings";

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

export type WorldSaveState = "idle" | "saving" | "saved" | "error";

export type WorldPatch = {
  filmGrain?: number;
  shadow?: Partial<ShadowSettings>;
  touch?: Partial<TouchPhysics>;
};

export type EngineWorldApi = {
  settings(): WorldSettings;
  saveState(): WorldSaveState;
  subscribe(
    cb: (state: { settings: WorldSettings; saveState: WorldSaveState }) => void,
  ): () => void;
  update(patch: WorldPatch): void;
  reset(): void;
  previewGrain(on: boolean): void;
  readout(): readonly (readonly [string, string])[];
};

export type EnginePlayerApi = {
  readonly scenes: readonly { readonly id: CurrentScene; readonly label: string }[];
  currentScene(): CurrentScene | undefined;
  subscribe(
    cb: (state: {
      scene: CurrentScene | undefined;
      skin: number;
      phone: number;
      canCloseDialog: boolean;
    }) => void,
  ): () => void;
  teleport(scene: CurrentScene): Promise<void>;
  readonly skins: readonly { readonly id: number; readonly label: string }[];
  skin(): number;
  setSkin(skin: number): void;
  readonly phones: readonly { readonly id: number; readonly label: string }[];
  phone(): number;
  setPhone(phone: number): void;
  unlock(): void;
  canCloseDialog(): boolean;
  closeDialog(): void;
  showHiddenTips(): void;
};

export type MixEntry = {
  readonly id: string;
  readonly label: string;
  readonly group: string;
  readonly isLoop: boolean;
  readonly defaultVolume: number;
  readonly defaultRate: number;
  readonly volume: number;
  readonly rate: number;
  readonly playing: boolean;
};

export type FootstepSpatial = {
  readonly minVolume: number;
  readonly maxVolume: number;
  readonly maxPan: number;
};

export type EngineAudioSnapshot = {
  readonly muted: boolean;
  readonly latencyMs: number;
  readonly calibration: {
    readonly running: boolean;
    readonly activeBeat: number;
    readonly reportedMs: number | null;
  };
  readonly entries: readonly MixEntry[];
  readonly footstep: FootstepSpatial;
};

export type EngineAudioApi = {
  readonly latencyMinMs: number;
  readonly latencyMaxMs: number;
  snapshot(): EngineAudioSnapshot;
  subscribe(cb: (state: EngineAudioSnapshot) => void): () => void;
  muted(): boolean;
  setMuted(muted: boolean): void;
  latencyMs(): number;
  setLatencyMs(ms: number): void;
  resetLatency(): void;
  calibration(): {
    readonly running: boolean;
    readonly activeBeat: number;
    readonly reportedMs: number | null;
  };
  toggleCalibration(): void;
  stopCalibration(): void;
  entries(): readonly MixEntry[];
  updateEntry(id: string, patch: { volume?: number; rate?: number }): void;
  resetEntry(id: string): void;
  toggleEntry(id: string): void;
  stopAll(): void;
  resetAll(): void;
  footstep(): FootstepSpatial;
  footstepDefaults(): FootstepSpatial;
  updateFootstep(patch: Partial<FootstepSpatial>): void;
  resetFootstep(): void;
  footstepReadout(): { readonly volume: number; readonly pan: number; readonly depthT: number };
};

export type EngineHost = {
  host: LayoutHost;
  backend: LayoutBackend;
  /** Uploaded sound effects for the engine's SFX browser. */
  sounds(): readonly SfxAsset[];
  /** Unified world tuning (film grain, shadow, touch physics), backed by Convex. */
  world: EngineWorldApi;
  /** Player teleport, outfit, and quick-fix actions. */
  playerTools: EnginePlayerApi;
  /** Audio mixer, footstep spatial settings, and latency calibration. */
  audio: EngineAudioApi;
  /** Live key-value pairs for the readouts overlay. */
  readouts(): readonly (readonly [string, string])[];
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
  /** What the game shows about itself (hitboxes, readouts). */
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
