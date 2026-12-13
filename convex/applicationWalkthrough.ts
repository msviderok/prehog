import { type Infer, v } from 'convex/values'
import { mutation, query, type QueryCtx } from './_generated/server'
import { walkthroughStopId } from './fields'
import * as Users from './model/users'

function canonical(id: Infer<typeof walkthroughStopId>) {
  return id === 'who' || id === 'do' ? 'role' : id
}

async function getMyProgress(ctx: QueryCtx) {
  const user = await Users.getCurrentUser(ctx)
  const progress = await ctx.db
    .query('application_walkthrough')
    .withIndex('by_user', (q) => q.eq('userId', user._id))
    .unique()
  return { userId: user._id, progress }
}

export const getMyVisited = query({
  args: {},
  returns: v.array(walkthroughStopId),
  handler: async (ctx) => {
    const { progress } = await getMyProgress(ctx)
    return [...new Set(progress?.visited.map(canonical))]
  },
})

export const markVisited = mutation({
  args: { stopId: walkthroughStopId },
  returns: v.null(),
  handler: async (ctx, args) => {
    const stopId = canonical(args.stopId)
    const { userId, progress } = await getMyProgress(ctx)
    if (!progress) {
      await ctx.db.insert('application_walkthrough', { userId, visited: [stopId] })
    } else if (!progress.visited.includes(stopId)) {
      await ctx.db.patch('application_walkthrough', progress._id, {
        visited: [...new Set([...progress.visited.map(canonical), stopId])],
      })
    }
    return null
  },
})
