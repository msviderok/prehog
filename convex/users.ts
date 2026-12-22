import { v, type Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import { action, env, mutation, query, type ActionCtx } from './_generated/server'
import { badData } from './errors'
import { sceneSchema } from './fields'
import { sendMessageToBot } from './helpers'
import * as Chats from './model/chats'
import * as Pings from './model/pings'
import type { PingLimit } from './model/pings'
import * as Users from './model/users'
import { asyncMap, pick, pruneNull } from 'convex-helpers'

export const current = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    return user
  },
})

export const ensureCurrent = mutation({
  args: {
    clerkUserId: v.string(),
  },
  handler: async (ctx, args) => {
    await Users.ensureUserExists(ctx, args)
  },
})

export const usersWithChat = query(async (ctx) => {
  const user = await Users.getCurrentUser(ctx)
  const myChatMemberIds = await ctx.db
    .query('chat_members')
    .withIndex('by_user', (q) => q.eq('userId', user._id))
    .collect()

  const myChatIds = myChatMemberIds.map(({ chatId }) => chatId)
  const users = await Promise.all(
    myChatIds.map(async (id) => {
      const member = await ctx.db
        .query('chat_members')
        .filter((q) => q.and(q.eq(q.field('chatId'), id), q.neq(q.field('userId'), user._id)))
        .unique()
      return member ? ctx.db.get('users', member.userId) : null
    }),
  )

  return users.filter((u): u is NonNullable<typeof u> => !!u)
})

export const listOnlineUsers = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const ids = await asyncMap(
      await ctx.db
        .query('users')
        .filter((q) => q.neq(q.field('_id'), user._id))
        .collect(),
      async (u) => {
        const presence = (await ctx.db.get('presence', u.presenceId))!
        return presence.isOnline ? u._id : null
      },
    )

    return pruneNull(ids)
  },
})

export const unconnectedUsers = query(async (ctx) => {
  const user = await Users.getCurrentUser(ctx)
  const allUsers = await ctx.db
    .query('users')
    .filter((q) => q.neq(q.field('_id'), user._id))
    .collect()
  const myChats = await Chats.getMyChats(ctx)

  const participantsOfMyChats = await Promise.all(
    myChats.map((chat) =>
      ctx.db
        .query('chat_members')
        .withIndex('by_chat', (q) => q.eq('chatId', chat._id))
        .collect(),
    ),
  )

  const connectedUserIds = participantsOfMyChats.reduce(
    (acc, participants) => {
      for (const p of participants) {
        // ignore me
        if (p.userId === user._id) continue
        // include users my user has chats with
        if (acc.includes(p.userId) === false) acc.push(p.userId)
      }
      return acc
    },
    [] as Array<Id<'users'>>,
  )

  const usersWithNoChats = allUsers.filter((u) => connectedUserIds.includes(u._id) === false)
  return usersWithNoChats
})

export const listAllUsers = query(async (ctx) => {
  const user = await Users.getCurrentUser(ctx)
  const allUsers = await ctx.db
    .query('users')
    .filter((q) => q.neq(q.field('_id'), user._id))
    .collect()

  return allUsers
})

export const byId = query({
  args: {
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    return ctx.db.get('users', args.userId)
  },
})

export const getProfile = query({
  args: {
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    const user = (await ctx.db.get('users', args.userId))!
    return pick(user, ['avatar', 'fullname'])
  },
})

export const byChatId = query({
  args: {
    chatId: v.id('chats'),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    const members = await ctx.db
      .query('chat_members')
      .withIndex('by_chat', (q) => q.eq('chatId', args.chatId))
      .collect()

    const contactMember = members.find((m) => m.userId !== user._id)
    if (!contactMember) throw new Error('No contact member found')

    const contactUser = await ctx.db.get('users', contactMember.userId)
    if (!contactUser) throw new Error('Contact user not found')
    return contactUser
  },
})

export const isOnline = query({
  args: {
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get('users', args.userId)
    if (!user) throw new Error(`User not found: ${args.userId}`)
    const presence = (await ctx.db.get('presence', user.presenceId))!
    return presence.isOnline
  },
})

export const floatingPanels = query({
  handler: async (ctx) => {
    const user = await Users.getCurrentUser(ctx)
    const panels = await ctx.db
      .query('floating_panels')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect()
    return panels
  },
})

const pingResult = v.union(
  v.object({ ok: v.literal(true) }),
  v.object({ ok: v.literal(false), reason: v.literal('cooldown'), retryAfter: v.number() }),
  v.object({ ok: v.literal(false), reason: v.union(v.literal('not_configured'), v.literal('failed')) }),
)

/** The limit under `limits[0]` belongs to this visitor alone, and is given back if nothing was sent. */
async function ping(
  ctx: ActionCtx,
  limits: [PingLimit, ...PingLimit[]],
  lines: string[],
): Promise<Infer<typeof pingResult>> {
  if (!env.TG_BOT_TOKEN || !env.TG_BOT_CHAT_ID) return { ok: false, reason: 'not_configured' }
  const retryAfter: number = await ctx.runMutation(internal.pings.take, { limits })
  if (retryAfter > 0) return { ok: false, reason: 'cooldown', retryAfter }

  const outcome = await sendMessageToBot(lines.join('\n'))
  if (outcome === 'sent') return { ok: true }
  await ctx.runMutation(internal.pings.forget, { key: limits[0].key })
  return { ok: false, reason: outcome }
}

/** The "Ping me" button. Works signed out too, so who is asking comes from their session, never from the arguments. */
export const pingAdmin = action({
  args: {
    clientKey: v.string(),
    scene: v.optional(v.union(sceneSchema, v.literal('login'))),
  },
  returns: pingResult,
  handler: async (ctx, { clientKey, scene }) => {
    const identity = await ctx.auth.getUserIdentity()
    const where = scene ? [scene === 'login' ? 'At the sign-in screen' : `In the "${scene}" scene`] : []
    if (identity) {
      return ping(
        ctx,
        [{ key: `user:${identity.tokenIdentifier}`, ...Pings.MANUAL_PING }],
        ['🔔 Ping!', ...Pings.describeUser(identity), ...where],
      )
    }
    if (!/^[\w-]{8,64}$/.test(clientKey)) badData()
    return ping(
      ctx,
      [{ key: `guest:${clientKey}`, ...Pings.MANUAL_PING }, Pings.ALL_GUESTS],
      ['🔔 Ping!', `Guest ${clientKey.slice(0, 4)}`, ...where],
    )
  },
})

/** Sent by the game itself when someone from PostHog lands in it. Everyone else is ignored. */
export const announceArrival = action({
  args: {},
  returns: v.union(pingResult, v.null()),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity || !Pings.verifiedPosthogEmail(identity)) return null
    return ping(
      ctx,
      [{ key: `arrival:${identity.tokenIdentifier}`, ...Pings.ARRIVAL_PING }],
      ['👋 Someone from PostHog is in the game', ...Pings.describeUser(identity)],
    )
  },
})
