import { v } from 'convex/values'
import { sanitizeTouchPhysics } from '../src/lib/touch-physics'
import { env, mutation, query } from './_generated/server'
import { badData } from './errors'
import { touchPhysicsSettings } from './fields'
import * as Users from './model/users'

export const get = query({
  args: {},
  returns: v.object({ settings: v.union(touchPhysicsSettings, v.null()), canEdit: v.boolean() }),
  handler: async (ctx) => {
    // Guests walk and jump with the same settings, so this one works signed out.
    const identity = await ctx.auth.getUserIdentity()
    const user = identity && (await Users.findUserByExternalId(ctx, identity.subject))
    const doc = await ctx.db.query('touch_physics_settings').first()
    return { settings: doc?.settings ?? null, canEdit: !!user && user._id === env.ADMIN_ID }
  },
})

export const save = mutation({
  args: { settings: touchPhysicsSettings },
  returns: v.null(),
  handler: async (ctx, { settings }) => {
    const user = await Users.getCurrentUser(ctx)
    if (user._id !== env.ADMIN_ID) badData()

    const doc = await ctx.db.query('touch_physics_settings').first()
    const value = { settings: sanitizeTouchPhysics(settings), updatedAt: Date.now() }
    if (doc) await ctx.db.replace('touch_physics_settings', doc._id, value)
    else await ctx.db.insert('touch_physics_settings', value)
    return null
  },
})

export const reset = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    if (user._id !== env.ADMIN_ID) badData()

    const doc = await ctx.db.query('touch_physics_settings').first()
    if (doc) await ctx.db.delete('touch_physics_settings', doc._id)
    return null
  },
})
