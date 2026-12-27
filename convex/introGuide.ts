import { type Infer, v } from 'convex/values'
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server'
import { introTourStatus, introTourStep, introTourTrack } from './fields'
import * as Users from './model/users'

export type IntroTourStatus = Infer<typeof introTourStatus>
export type IntroTourStep = Infer<typeof introTourStep>
export type IntroTourTrack = Infer<typeof introTourTrack>

const DEFAULT_STATE = {
  introSeen: false,
  tourStatus: 'idle' as IntroTourStatus,
  tourTrack: 'quick' as IntroTourTrack,
  tourStep: 'experience' as IntroTourStep,
}

const stateReturn = v.object({
  introSeen: v.boolean(),
  tourStatus: introTourStatus,
  tourTrack: introTourTrack,
  tourStep: introTourStep,
})

function visitorOwnerKey(visitorId?: string) {
  const trimmed = visitorId?.trim()
  if (!trimmed || trimmed.length > 128) return null
  return `visitor:${trimmed}`
}

async function resolveOwnerKey(ctx: QueryCtx | MutationCtx, visitorId?: string) {
  const identity = await ctx.auth.getUserIdentity()
  if (identity) {
    const user = await Users.findUserByExternalId(ctx, identity.subject)
    if (user) return `user:${user._id}`
  }
  return visitorOwnerKey(visitorId)
}

export const get = query({
  args: { visitorId: v.optional(v.string()) },
  /** `null` while nobody knows who is asking, e.g. before the sign-in has arrived. That is not a new visitor. */
  returns: v.union(stateReturn, v.null()),
  handler: async (ctx, args) => {
    const ownerKey = await resolveOwnerKey(ctx, args.visitorId)
    if (!ownerKey) return null
    const row = await ctx.db
      .query('intro_guide_state')
      .withIndex('by_owner', (q) => q.eq('ownerKey', ownerKey))
      .unique()
    if (!row) return DEFAULT_STATE
    return {
      introSeen: row.introSeen,
      tourStatus: row.tourStatus,
      tourTrack: row.tourTrack ?? DEFAULT_STATE.tourTrack,
      tourStep: row.tourStep,
    }
  },
})

export const save = mutation({
  args: {
    visitorId: v.optional(v.string()),
    introSeen: v.optional(v.boolean()),
    tourStatus: v.optional(introTourStatus),
    tourTrack: v.optional(introTourTrack),
    tourStep: v.optional(introTourStep),
  },
  returns: stateReturn,
  handler: async (ctx, args) => {
    const ownerKey = await resolveOwnerKey(ctx, args.visitorId)
    if (!ownerKey) return DEFAULT_STATE
    const existing = await ctx.db
      .query('intro_guide_state')
      .withIndex('by_owner', (q) => q.eq('ownerKey', ownerKey))
      .unique()
    const next = {
      introSeen: args.introSeen ?? existing?.introSeen ?? DEFAULT_STATE.introSeen,
      tourStatus: args.tourStatus ?? existing?.tourStatus ?? DEFAULT_STATE.tourStatus,
      tourTrack: args.tourTrack ?? existing?.tourTrack ?? DEFAULT_STATE.tourTrack,
      tourStep: args.tourStep ?? existing?.tourStep ?? DEFAULT_STATE.tourStep,
    }
    if (existing) {
      await ctx.db.patch('intro_guide_state', existing._id, { ...next, updatedAt: Date.now() })
    } else {
      await ctx.db.insert('intro_guide_state', { ownerKey, ...next, updatedAt: Date.now() })
    }
    return next
  },
})

export const claimVisitor = mutation({
  args: { visitorId: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    const guestKey = visitorOwnerKey(args.visitorId)
    if (!guestKey) return null

    const guestRow = await ctx.db
      .query('intro_guide_state')
      .withIndex('by_owner', (q) => q.eq('ownerKey', guestKey))
      .unique()
    if (!guestRow) return null

    const userKey = `user:${user._id}`
    const userRow = await ctx.db
      .query('intro_guide_state')
      .withIndex('by_owner', (q) => q.eq('ownerKey', userKey))
      .unique()

    if (!userRow) {
      await ctx.db.insert('intro_guide_state', {
        ownerKey: userKey,
        introSeen: guestRow.introSeen,
        tourStatus: guestRow.tourStatus,
        tourTrack: guestRow.tourTrack,
        tourStep: guestRow.tourStep,
        updatedAt: Date.now(),
      })
    } else {
      const adoptTour = userRow.tourStatus === 'idle' && guestRow.tourStatus !== 'idle'
      await ctx.db.patch('intro_guide_state', userRow._id, {
        introSeen: userRow.introSeen || guestRow.introSeen,
        tourStatus: adoptTour ? guestRow.tourStatus : userRow.tourStatus,
        tourTrack: adoptTour ? guestRow.tourTrack : userRow.tourTrack,
        tourStep: adoptTour ? guestRow.tourStep : userRow.tourStep,
        updatedAt: Date.now(),
      })
    }
    await ctx.db.delete('intro_guide_state', guestRow._id)
    return null
  },
})
