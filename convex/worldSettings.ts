import { v } from 'convex/values'
import { sanitizeWorldSettings } from '../engine-bridge/world-settings'
import { env, mutation, query } from './_generated/server'
import { badData } from './errors'
import { worldSettings } from './fields'
import * as Users from './model/users'

export const get = query({
  args: {},
  returns: v.object({ settings: v.union(worldSettings, v.null()), canEdit: v.boolean() }),
  handler: async (ctx) => {
    // Guests play with the same world tuning, so this query works signed out.
    const identity = await ctx.auth.getUserIdentity()
    const user = identity && (await Users.findUserByExternalId(ctx, identity.subject))
    const doc = await ctx.db.query('world_settings').first()
    return { settings: doc?.settings ?? null, canEdit: !!user && user._id === env.ADMIN_ID }
  },
})

export const save = mutation({
  args: { settings: worldSettings },
  returns: v.null(),
  handler: async (ctx, { settings }) => {
    const user = await Users.getCurrentUser(ctx)
    if (user._id !== env.ADMIN_ID) badData()

    const doc = await ctx.db.query('world_settings').first()
    const value = { settings: sanitizeWorldSettings(settings), updatedAt: Date.now() }
    if (doc) await ctx.db.replace('world_settings', doc._id, value)
    else await ctx.db.insert('world_settings', value)
    return null
  },
})

export const reset = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    if (user._id !== env.ADMIN_ID) badData()

    const doc = await ctx.db.query('world_settings').first()
    if (doc) await ctx.db.delete('world_settings', doc._id)
    return null
  },
})
