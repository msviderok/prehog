import type { UserIdentity } from 'convex/server'
import { isPosthogEmail } from '../../src/lib/posthogEmail'
import type { MutationCtx } from '../_generated/server'

export type PingLimit = { key: string; limit: number; windowMs: number }

const MINUTE = 60_000

export const MANUAL_PING = { limit: 1, windowMs: MINUTE }
/** Guests pick their own key, so a script could make up new ones. This caps all of them together. */
export const ALL_GUESTS: PingLimit = { key: 'guests', limit: 20, windowMs: 10 * MINUTE }
export const ARRIVAL_PING = { limit: 1, windowMs: 30 * MINUTE }

function findCooldown(ctx: MutationCtx, key: string) {
  return ctx.db
    .query('ping_cooldowns')
    .withIndex('by_key', (q) => q.eq('key', key))
    .unique()
}

/** Uses up one ping on every limit, or on none of them. Returns how many seconds are left to wait. */
export async function takePing(ctx: MutationCtx, limits: PingLimit[]) {
  const now = Date.now()
  const windows = await Promise.all(
    limits.map(async ({ key, limit, windowMs }) => {
      const existing = await findCooldown(ctx, key)
      const current = existing && existing.startedAt + windowMs > now ? existing : null
      const waitMs = current && current.count >= limit ? current.startedAt + windowMs - now : 0
      return { key, existing, current, waitMs }
    }),
  )
  const waitMs = Math.max(...windows.map((window) => window.waitMs))
  if (waitMs > 0) return Math.ceil(waitMs / 1000)

  for (const { key, existing, current } of windows) {
    const next = { startedAt: current?.startedAt ?? now, count: (current?.count ?? 0) + 1 }
    if (existing) await ctx.db.patch('ping_cooldowns', existing._id, next)
    else await ctx.db.insert('ping_cooldowns', { key, ...next })
  }
  return 0
}

/** The message never left, so let them try again right away. */
export async function forgetPing(ctx: MutationCtx, key: string) {
  const existing = await findCooldown(ctx, key)
  if (existing) await ctx.db.delete('ping_cooldowns', existing._id)
}

/** The email Clerk vouches for, if it is a PostHog one. */
export function verifiedPosthogEmail(identity: UserIdentity) {
  return identity.emailVerified === true && isPosthogEmail(identity.email) ? identity.email : undefined
}

export function describeUser(identity: UserIdentity) {
  const lines = [
    [identity.name ?? 'Someone without a name', identity.email && `<${identity.email}>`].filter(Boolean).join(' '),
  ]
  if (isPosthogEmail(identity.email)) {
    lines.push(verifiedPosthogEmail(identity) ? '⭐ @posthog.com' : '@posthog.com, but the email is not verified')
  }
  return lines
}
