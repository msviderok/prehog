import { v } from 'convex/values'
import { BATCHING_INTERVAL_MS, HAT_INDEX, PHONES_COUNT } from '../src/lib/constants'
import { env, mutation, query } from './_generated/server'
import { sceneSchema } from './fields'
import { liveSpawn } from './model/layouts'
import { currentKey, currentXPositions, OLD_SCENE } from './model/scenes'
import * as Users from './model/users'
import { badData } from './errors'
import type { Doc } from './_generated/dataModel'
import type { CurrentScene } from '../engine-bridge/layout-types'

function pickInitialData(pos: Doc<'game_user_positions'> | null, state: Doc<'game_user_state'> | null) {
  return {
    x: pos?.x ?? null,
    y: pos?.y ?? null,
    isWalking: state?.isWalking ?? false,
    direction: state?.movementDir ?? ('right' as const),
    hat: state?.hat ?? 0,
    skin: state?.skin ?? 0,
    phone: state?.phone ?? 0,
    scene: currentKey(state?.scene ?? 'main'),
  }
}

export const getMyPosition = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const pos = await ctx.db.get('game_user_positions', user.gameUserPositionId)
    return { x: pos?.x ?? null, y: pos?.y ?? null }
  },
})

export const getMyInitialState = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const pos = await ctx.db.get('game_user_positions', user.gameUserPositionId)
    const state = await ctx.db.get('game_user_state', user.gameUserStateId)
    return pickInitialData(pos, state)
  },
})

export const getInitialState = mutation({
  args: {
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    const user = (await ctx.db.get('users', args.userId))!
    const pos = await ctx.db.get('game_user_positions', user.gameUserPositionId)
    const state = await ctx.db.get('game_user_state', user.gameUserStateId)
    return pickInitialData(pos, state)
  },
})

export const shouldSendRealTimeMovement = query({
  handler: async (ctx) => {
    const onlineCount = await ctx.db.query('users_online_count').first()
    return onlineCount != null && onlineCount.count > 1
  },
})

export const sendMyBatch = mutation({
  args: {
    batch: v.array(
      v.object({
        type: v.literal('move'),
        x: v.number(),
        y: v.optional(v.number()),
        t: v.number(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now() - BATCHING_INTERVAL_MS
    const user = await Users.getCurrentUser(ctx)
    const existingBatch = await ctx.db.get('game_event_batches', user.gameEventBatchesId)
    const batch = args.batch.map((i) => ({ ...i, t: now + i.t }))

    const last = batch[batch.length - 1]
    const existingPos = await ctx.db.get('game_user_positions', user.gameUserPositionId)
    if (existingPos && last) {
      await ctx.db.patch('game_user_positions', user.gameUserPositionId, { x: last.x, y: last.y })
    }

    if (existingBatch) {
      await ctx.db.patch('game_event_batches', existingBatch._id, { batch })
      return
    }

    await ctx.db.insert('game_event_batches', { batch })
  },
})

export const isUserAdmin = query({
  args: {
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    const user = (await ctx.db.get('users', args.userId))!
    return user._id === env.ADMIN_ID
  },
})

export const getPlayerBatch = query({
  args: {
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    const user = (await ctx.db.get('users', args.userId))!
    const batch = (await ctx.db.get('game_event_batches', user.gameEventBatchesId))!
    return batch
  },
})

export const getPlayerGameState = query({
  args: {
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    const user = (await ctx.db.get('users', args.userId))!
    const state = (await ctx.db.get('game_user_state', user.gameUserStateId))!
    return {
      ...state,
      scene: currentKey(state.scene),
      lastKnownXPosition: currentXPositions(state.lastKnownXPosition),
    }
  },
})

export const setIsWalking = mutation({
  args: {
    isWalking: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    await ctx.db.patch('game_user_state', user.gameUserStateId, { isWalking: args.isWalking })
  },
})

export const setDirection = mutation({
  args: {
    direction: v.union(v.literal(-1), v.literal(1)),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    await ctx.db.patch('game_user_state', user.gameUserStateId, {
      movementDir: args.direction === -1 ? 'left' : 'right',
    })
  },
})

export const setIsRunning = mutation({
  args: {
    isRunning: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    await ctx.db.patch('game_user_state', user.gameUserStateId, { isRunning: args.isRunning })
  },
})

export const setScene = mutation({
  args: {
    scene: sceneSchema,
    x: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    const scene = currentKey(args.scene)
    const spawn = await liveSpawn(ctx, scene)
    const currentState = (await ctx.db.get('game_user_state', user.gameUserStateId))!
    const currentPosition = (await ctx.db.get('game_user_positions', user.gameUserPositionId))!
    const left = currentKey(currentState.scene)
    const positions = currentXPositions(currentState.lastKnownXPosition)

    await ctx.db.patch('game_user_state', user.gameUserStateId, {
      scene,
      isRunning: false,
      isWalking: false,
      phoneOut: false,
      movementDir: 'right',
      y: spawn.y,
      lastKnownXPosition: {
        ...positions,
        [left]: args.x ?? currentPosition.x,
      },
    })

    await ctx.db.patch('game_event_batches', user.gameEventBatchesId, { batch: [] })
    await ctx.db.patch('game_user_positions', user.gameUserPositionId, {
      x: positions?.[scene] ?? spawn.x,
      y: undefined,
    })

    const existingLastKnownX = await ctx.db
      .query('game_user_last_known_x')
      .withIndex('by_user_scene', (q) => q.eq('userId', user._id).eq('scene', left))
      .first()
    if (existingLastKnownX) {
      await ctx.db.patch('game_user_last_known_x', existingLastKnownX._id, { x: args.x })
    } else {
      await ctx.db.insert('game_user_last_known_x', {
        userId: user._id,
        scene: left,
        x: args.x ?? currentPosition.x,
      })
    }
  },
})

export const currentScene = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const state = (await ctx.db.get('game_user_state', user.gameUserStateId))!
    const scene = currentKey(state.scene)
    return { scene, lastKnownXPosition: currentXPositions(state.lastKnownXPosition)?.[scene] }
  },
})

export const getMyIsWalking = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const state = (await ctx.db.get('game_user_state', user.gameUserStateId))!
    return state.isWalking
  },
})

export const getMyIsRunning = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const state = (await ctx.db.get('game_user_state', user.gameUserStateId))!
    return state.isRunning
  },
})

export const getMyHat = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const state = (await ctx.db.get('game_user_state', user.gameUserStateId))!
    return state.hat
  },
})

export const getMySkin = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const state = (await ctx.db.get('game_user_state', user.gameUserStateId))!
    return state.skin
  },
})

export const updateMyPosition = mutation({
  args: {
    x: v.number(),
    y: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    if (Number.isNaN(args.x)) {
      const state = (await ctx.db.get('game_user_state', user.gameUserStateId))!
      const scene = currentKey(state.scene)
      const initialX = (await liveSpawn(ctx, scene)).x
      await ctx.db.patch('game_user_positions', user.gameUserPositionId, { x: initialX, y: undefined })
      await ctx.db.patch('game_user_state', user.gameUserStateId, {
        lastKnownXPosition: { ...currentXPositions(state.lastKnownXPosition), [scene]: initialX },
      })
    } else {
      await ctx.db.patch('game_user_positions', user.gameUserPositionId, { x: args.x, y: args.y })
    }
  },
})

export const updateHat = mutation({
  args: {
    hat: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    const isAdmin = user._id === env.ADMIN_ID
    if (args.hat === HAT_INDEX['admin'] && isAdmin === false) badData()
    await ctx.db.patch('game_user_state', user.gameUserStateId, { hat: args.hat })
  },
})

export const updateSkin = mutation({
  args: {
    skin: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    await ctx.db.patch('game_user_state', user.gameUserStateId, { skin: args.skin })
  },
})

export const updatePhone = mutation({
  args: {
    phone: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    if (!Number.isInteger(args.phone) || args.phone < 0 || args.phone >= PHONES_COUNT) badData()
    await ctx.db.patch('game_user_state', user.gameUserStateId, { phone: args.phone })
  },
})

/** Others see the phone in the paw. */
export const setPhoneOut = mutation({
  args: {
    out: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    const state = (await ctx.db.get('game_user_state', user.gameUserStateId))!
    if ((state.phoneOut ?? false) === args.out) return
    await ctx.db.patch('game_user_state', user.gameUserStateId, { phoneOut: args.out })
  },
})

export const updateVisuals = mutation({
  args: {
    skin: v.number(),
    hat: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    await ctx.db.patch('game_user_state', user.gameUserStateId, { skin: args.skin, hat: args.hat })
  },
})

export const getLastKnownXPositions = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const lastKnownX = await ctx.db
      .query('game_user_last_known_x')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect()
    const positions: Partial<Record<CurrentScene, number>> = {}
    // A row with the new name wins over the one it replaces.
    for (const { scene, x } of lastKnownX) if (scene === OLD_SCENE) positions.experience = x
    for (const { scene, x } of lastKnownX) if (scene !== OLD_SCENE) positions[scene] = x
    return positions
  },
})
