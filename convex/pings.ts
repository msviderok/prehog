import { v } from 'convex/values'
import { internalMutation } from './_generated/server'
import * as Pings from './model/pings'

export const take = internalMutation({
  args: { limits: v.array(v.object({ key: v.string(), limit: v.number(), windowMs: v.number() })) },
  returns: v.number(),
  handler: (ctx, { limits }) => Pings.takePing(ctx, limits),
})

export const forget = internalMutation({
  args: { key: v.string() },
  returns: v.null(),
  handler: async (ctx, { key }) => {
    await Pings.forgetPing(ctx, key)
    return null
  },
})
