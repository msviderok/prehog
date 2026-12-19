import { ConvexError, v } from 'convex/values'
import { internalMutation, internalQuery, query, type QueryCtx } from './_generated/server'
import { admin } from './layoutPublishing'
import { uploadFields } from './layoutPublishingFields'
import { uploadFor } from './model/layouts'
import { scenes, type Snapshot, type UploadSource } from '../engine-bridge/layout-types'

export const authorize = internalQuery({
  args: {},
  handler: admin,
})

function leaseFor(ctx: QueryCtx, sha256: string) {
  return ctx.db.query('layout_upload_leases').withIndex('by_sha256', (q) => q.eq('sha256', sha256)).unique()
}

const leaseArgs = { sha256: v.string(), lease: v.string() }
export const reserve = internalMutation({
  args: leaseArgs,
  handler: async (ctx, { sha256, lease }) => {
    const row = await uploadFor(ctx, sha256)
    if (row) {
      const { key, url, width, height, footprint } = row
      return { sha256, key, url, width, height, footprint }
    }
    const existing = await leaseFor(ctx, sha256)
    if (existing && existing.expires > Date.now()) throw new ConvexError('Upload failed. Try again.')
    const expires = Date.now() + 11 * 60 * 1000
    if (existing) await ctx.db.patch('layout_upload_leases', existing._id, { lease, expires })
    else await ctx.db.insert('layout_upload_leases', { sha256, lease, expires })
    return null
  },
})

export const finish = internalMutation({
  args: { ...leaseArgs, result: v.union(v.null(), uploadFields) },
  handler: async (ctx, { sha256, lease, result }) => {
    const existing = await leaseFor(ctx, sha256)
    if (existing?.lease !== lease) throw new ConvexError('Upload failed. Try again.')
    if (result) await ctx.db.insert('layout_uploads', { ...result, uploadedAt: Date.now() })
    await ctx.db.delete('layout_upload_leases', existing._id)
  },
})

export const used = query({
  args: {},
  handler: async (ctx) => {
    const owner = await admin(ctx)
    const snapshots = await Promise.all(scenes.flatMap((key) => [
      ctx.db.query('layout_live').withIndex('by_key', (q) => q.eq('key', key)).unique(),
      ctx.db.query('layout_drafts').withIndex('by_owner_key', (q) => q.eq('owner', owner).eq('key', key)).unique(),
    ]))
    const images = new Map<string, { name: string; upload: UploadSource }>()
    for (const row of snapshots) {
      const snapshot: Snapshot | undefined = row?.snapshot
      if (!snapshot || !('scene' in snapshot)) continue
      for (const element of snapshot.elements) {
        if (element.kind === 'asset' && element.upload && !images.has(element.asset))
          images.set(element.asset, { name: element.asset, upload: element.upload })
      }
    }
    return [...images.values()]
  },
})
