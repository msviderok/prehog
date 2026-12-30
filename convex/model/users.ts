import type { UserJSON } from '@clerk/backend'
import { asyncMap } from 'convex-helpers'
import { liveSpawn } from './layouts'
import { currentKey } from './scenes'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { authMismtach, unauthenticated } from '../errors'
import * as Calls from './calls'
import * as FloatingPanels from './floatingPanels'

/** @throws */
export async function getCurrentUser(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity()
  if (identity === null) unauthenticated()
  const user = await getUserByExternalId(ctx, identity.subject)
  return user
}

export function findUserByExternalId(ctx: QueryCtx, externalId: string) {
  return ctx.db
    .query('users')
    .withIndex('by_clerkId', (q) => q.eq('externalId', externalId))
    .unique()
}

/** Get a user by their external ID (Clerk subject) */
export async function getUserByExternalId(ctx: QueryCtx, externalId: string) {
  const user = await findUserByExternalId(ctx, externalId)
  if (user == null) authMismtach()
  return user
}

export async function ensureUserExists(ctx: MutationCtx, userData: UserJSON | { clerkUserId: string }) {
  const hasUserData = 'id' in userData
  const clerkUserId = hasUserData ? userData.id : userData.clerkUserId
  const user = await ctx.db
    .query('users')
    .withIndex('by_clerkId', (q) => q.eq('externalId', clerkUserId))
    .unique()

  if (user) {
    const [pos, state, batch] = await Promise.all([
      ctx.db.get('game_user_positions', user.gameUserPositionId),
      ctx.db.get('game_user_state', user.gameUserStateId),
      ctx.db.get('game_event_batches', user.gameEventBatchesId),
    ])

    const patch: Partial<Pick<typeof user, 'gameUserPositionId' | 'gameUserStateId' | 'gameEventBatchesId'>> = {}
    if (!pos) {
      patch.gameUserPositionId = await ctx.db.insert('game_user_positions', {
        x: (await liveSpawn(ctx, currentKey(state?.scene ?? 'main'))).x,
      })
    }
    if (!state) {
      patch.gameUserStateId = await ctx.db.insert('game_user_state', {
        isWalking: false,
        isRunning: false,
        movementDir: 'right',
        scene: 'main',
        hat: 0,
        skin: 0,
        y: (await liveSpawn(ctx, 'main')).y,
      })
    }
    if (!batch) {
      patch.gameEventBatchesId = await ctx.db.insert('game_event_batches', { batch: [] })
    }
    if (Object.keys(patch).length > 0) {
      await ctx.db.patch('users', user._id, patch)
    }
    return
  }

  const newHeartbeatId = await ctx.db.insert('heartbeats', { lastSeen: Date.now() })
  const newPresenceId = await ctx.db.insert('presence', { isOnline: false, heartbeatId: newHeartbeatId })
  const newGameEventBatchId = await ctx.db.insert('game_event_batches', { batch: [] })
  const spawn = await liveSpawn(ctx, 'main')
  const newGameUserPositionId = await ctx.db.insert('game_user_positions', { x: spawn.x })
  const newGameUserStateId = await ctx.db.insert('game_user_state', {
    isWalking: false,
    isRunning: false,
    movementDir: 'right',
    scene: 'main',
    hat: 0,
    skin: 0,
    y: spawn.y,
  })

  await ctx.db.insert('users', {
    externalId: clerkUserId,
    presenceId: newPresenceId,
    gameEventBatchesId: newGameEventBatchId,
    gameUserPositionId: newGameUserPositionId,
    gameUserStateId: newGameUserStateId,
    fullname: hasUserData ? `${userData.first_name} ${userData.last_name}` : 'Unknown User',
    avatar: hasUserData ? userData.image_url : undefined,
  })
}

export async function eraseUserFromExistence(ctx: MutationCtx, externalId: string) {
  const user = await ctx.db
    .query('users')
    .withIndex('by_clerkId', (q) => q.eq('externalId', externalId))
    .unique()
  if (!user) return

  await ctx.db.delete('users', user._id)
  await ctx.db.delete('game_event_batches', user.gameEventBatchesId)
  await ctx.db.delete('game_user_positions', user.gameUserPositionId)
  await asyncMap(
    await ctx.db
      .query('game_user_last_known_x')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect(),
    async (pos) => await ctx.db.delete('game_user_last_known_x', pos._id),
  )

  const presence = (await ctx.db.get('presence', user.presenceId))!
  await ctx.db.delete('presence', presence._id)
  await ctx.db.delete('heartbeats', presence.heartbeatId)

  await asyncMap(
    await ctx.db
      .query('chat_members')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect(),
    async (m) => await ctx.db.delete('chat_members', m._id),
  )

  await Calls.cleanupUserCalls(ctx, { userId: user._id })
  await FloatingPanels.deletePanelsForUser(ctx, user._id)
}
