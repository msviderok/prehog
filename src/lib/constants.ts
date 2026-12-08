import type { Doc } from '../../convex/_generated/dataModel'

/* The ratio of the game content height to the window height. */
export const GAME_CONTENT_HEIGHT_RATIO = 1

/**
 * Whether the browser supports setting the audio output device.
 * E.g. Chrome Android doesn't support `audiooutput` devices.
 */
export const HAVE_AUDIO_OUTPUT_SELECTOR =
  typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype

/* `x` offset on the hats.png sprite for the hog */
export const HAT_INDEX = {
  painter: 0,
  baseball: 1,
  chef: 2,
  cowboy: 3,
  'eye-patch': 4,
  childish: 5,
  glasses: 6,
  academic: 7,
  earing: 8,
  cone: 9,
  pineapple: 10,
  shades: 11,
  'top-hat': 12,
  antlers: 13,
  santa: 14,
  scarf: 15,
  admin: 16,
} as const
export const DEFAULT_HAT_INDEX = 0
export const HATS_BY_INDEX = Object.entries(HAT_INDEX).reduce(
  (acc, [k, idx]) => ((acc[idx] = k as keyof typeof HAT_INDEX), acc),
  {} as Record<number, keyof typeof HAT_INDEX>,
)

export const SKIN_INDEX = {
  hog: 0,
  dyno: 1,
  robohog: 2,
  spidey: 3,
  ghost: 4,
} as const
export const DEFAULT_SKIN_INDEX = 0
export const SKINS_BY_INDEX = Object.entries(SKIN_INDEX).reduce(
  (acc, [k, idx]) => ((acc[idx] = k as keyof typeof SKIN_INDEX), acc),
  {} as Record<number, keyof typeof SKIN_INDEX>,
)

export const SAMPLING_INTERVAL_MS = 33
export const BATCHING_INTERVAL_MS = 100
export const INTERPOLATION_DELAY_MS = 200
export const HEARTBEAT_MS = 10_000

export const PLAYER_JUMP_ANIMATION_FRAMES = 8
export const PLAYER_JUMP_ANIMATION_MS = 700
export const PLAYER_JUMP_ANIMATION_MS_PER_FRAME = PLAYER_JUMP_ANIMATION_MS / PLAYER_JUMP_ANIMATION_FRAMES
export const PLAYER_JUMP_START_ANIMATION_MS = 5 * PLAYER_JUMP_ANIMATION_MS_PER_FRAME
export const PLAYER_JUMP_END_ANIMATION_MS = 4 * PLAYER_JUMP_ANIMATION_MS_PER_FRAME
export const PLAYER_MARKER_FALL_ANIMATION_MS = 550
export const PLAYER_MARKER_VOID_CLOSE_MS = 280
export const PLAYER_MARKER_VOID_OPEN_MS = 280
export const PLAYER_MARKER_RISE_ANIMATION_MS = 420
export const PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS = 5_000

export const PLAYER_BASE_SPEED_PX_PER_SEC = 1000
export const PLAYER_RUNNING_SPEED_MOD = 2.0
export const PLAYER_SIZE = { width: 300, height: 300 } as const
export const PLAYER_HITBOX_SIZE = { width: 200, height: 300 } as const

export const COMMON_SCENE_HEIGHT = 1080
export const SCENE: Record<
  Doc<'game_user_state'>['scene'],
  {
    /** @description In px */
    width: number
    /** @description In px */
    height: number
    /** @description In "world units", 0 to 100 */
    playerInitialX: number
    /** @description In "world units", 0 to 100 */
    playerInitialY: number
  }
> = {
  main: { width: 9785, height: COMMON_SCENE_HEIGHT, playerInitialX: 2, playerInitialY: 83 },
  tour: { width: 6000, height: COMMON_SCENE_HEIGHT, playerInitialX: 8, playerInitialY: 80 },
  application: { width: 1920, height: COMMON_SCENE_HEIGHT, playerInitialX: 1, playerInitialY: 62 },
  pet: { width: 5000, height: COMMON_SCENE_HEIGHT, playerInitialX: 1, playerInitialY: 80 },
  personal: { width: 4200, height: COMMON_SCENE_HEIGHT, playerInitialX: 8, playerInitialY: 80 },
}

export const EVENT_MARKER_SIZE = { width: 80, height: 16 } as const
