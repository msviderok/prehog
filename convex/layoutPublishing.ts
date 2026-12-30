import { ConvexError, v } from 'convex/values'
import { env, internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import * as Users from './model/users'
import { draftFor, liveFor as headFor, uploadFor } from './model/layouts'
import { currentKey, currentSnapshot } from './model/scenes'
import { layoutKey, snapshot as snapshotValidator } from './layoutPublishingFields'
import { scenes, validateSnapshot, type LayoutKey, type Snapshot } from '../engine-bridge/layout-types'
import { changeSummary, normalizeSnapshot } from '../engine-bridge/revision'

const historyPageSize = 30

function fail(message: string): never {
  throw new ConvexError(message)
}

export async function admin(ctx: QueryCtx) {
  const user = await Users.getCurrentUser(ctx).catch(() => fail('Admin access required.'))
  if (user._id !== env.ADMIN_ID) fail('Admin access required.')
  return user._id
}

function draftSummary({
  version,
  updatedAt,
  snapshot,
}: Pick<Doc<'layout_drafts'>, 'version' | 'updatedAt' | 'snapshot'>) {
  return { version, updatedAt, snapshot: normalizeSnapshot(currentSnapshot(snapshot)) }
}

function expectDraft(draft: Doc<'layout_drafts'> | null, expected: number) {
  if ((draft?.version ?? 0) !== expected) fail('Draft changed. Load the latest draft and try again.')
}

function expectHead(head: Doc<'layout_live'> | null, expected: number) {
  if ((head?.revision ?? 0) !== expected) fail('Live revision changed. Review the latest revision and try again.')
}

function validate(key: LayoutKey, snapshot: Snapshot, allowPending = false) {
  const error = validateSnapshot(key, snapshot, allowPending)
  if (error) fail(error)
}

async function checkUploads(ctx: QueryCtx, snapshot: Snapshot) {
  if (!('scene' in snapshot)) return
  const uploads = new Map<string, Awaited<ReturnType<typeof uploadFor>>>()
  for (const element of snapshot.elements) {
    if (element.kind !== 'asset' || !element.upload) continue
    const { sha256, url, key: uploadKey, width, height, footprint } = element.upload
    if (!uploads.has(sha256)) uploads.set(sha256, await uploadFor(ctx, sha256))
    const row = uploads.get(sha256)
    if (
      !row ||
      row.url !== url ||
      row.key !== uploadKey ||
      row.width !== width ||
      row.height !== height ||
      row.footprint.x1 !== footprint.x1 ||
      row.footprint.y1 !== footprint.y1 ||
      row.footprint.x2 !== footprint.x2 ||
      row.footprint.y2 !== footprint.y2
    )
      fail('Upload the image again.')
  }
}

export const live = query({
  args: { key: layoutKey },
  handler: async (ctx, args) => {
    const head = await headFor(ctx, currentKey(args.key))
    return head && { revision: head.revision, snapshot: normalizeSnapshot(currentSnapshot(head.snapshot)) }
  },
})

export const state = query({
  args: { key: layoutKey },
  handler: async (ctx, args) => {
    const key = currentKey(args.key)
    const owner = await admin(ctx)
    const [draft, head] = await Promise.all([draftFor(ctx, owner, key), headFor(ctx, key)])
    return { draft: draft && draftSummary(draft), head: head?.revision ?? 0 }
  },
})

export const history = query({
  args: { key: layoutKey, before: v.optional(v.number()) },
  handler: async (ctx, { before, ...args }) => {
    const key = currentKey(args.key)
    await admin(ctx)
    if (before !== undefined && (!Number.isSafeInteger(before) || before < 1)) fail('Invalid revision.')
    const revisions = await ctx.db
      .query('layout_revisions')
      .withIndex('by_key_revision', (q) => {
        const byKey = q.eq('key', key)
        return before === undefined ? byKey : byKey.lt('revision', before)
      })
      .order('desc')
      .take(historyPageSize)
    return revisions.map(({ revision: revisionNumber, date, restoredFrom, snapshot, description, changes }) => ({
      revision: revisionNumber,
      date,
      ...(restoredFrom !== undefined && { restoredFrom }),
      ...(description && { description }),
      ...(changes && { changes }),
      summary:
        'scene' in snapshot
          ? { kind: 'layout' as const, elementCount: snapshot.elements.length }
          : { kind: 'perspective' as const, far: { scale: snapshot.far.scale }, near: { scale: snapshot.near.scale } },
    }))
  },
})

/** One published revision's snapshot, so the engine can compare and restore a draft. Admin only. */
export const revision = query({
  args: { key: layoutKey, revision: v.number() },
  handler: async (ctx, { revision: requested, ...args }) => {
    const key = currentKey(args.key)
    await admin(ctx)
    if (!Number.isSafeInteger(requested) || requested < 1) fail('Invalid revision.')
    const row = await ctx.db
      .query('layout_revisions')
      .withIndex('by_key_revision', (q) => q.eq('key', key).eq('revision', requested))
      .unique()
    return row && { revision: row.revision, snapshot: normalizeSnapshot(currentSnapshot(row.snapshot)) }
  },
})

export const saveDraft = mutation({
  args: {
    key: layoutKey,
    snapshot: snapshotValidator,
    expectedDraft: v.number(),
    expectedHead: v.optional(v.number()),
  },
  handler: async (ctx, { expectedDraft, expectedHead, ...args }) => {
    const key = currentKey(args.key)
    const snapshot = currentSnapshot(args.snapshot)
    const owner = await admin(ctx)
    const draft = await draftFor(ctx, owner, key)
    expectDraft(draft, expectedDraft)
    if (expectedHead !== undefined) expectHead(await headFor(ctx, key), expectedHead)
    validate(key, snapshot, true)
    await checkUploads(ctx, snapshot)
    const fields = {
      owner,
      key,
      version: expectedDraft + 1,
      updatedAt: Date.now(),
      snapshot: normalizeSnapshot(snapshot),
    }
    if (draft) await ctx.db.replace('layout_drafts', draft._id, fields)
    else await ctx.db.insert('layout_drafts', fields)
    return draftSummary(fields)
  },
})

function checkLive(key: LayoutKey, snapshot: Snapshot) {
  if (
    'scene' in snapshot &&
    snapshot.elements.some((a) => a.kind === 'asset' && a.upload && !a.upload.credit.confirmed)
  )
    fail('Review pending asset credits before publishing.')
  validate(key, snapshot)
}

async function advance(
  ctx: MutationCtx,
  key: LayoutKey,
  head: Doc<'layout_live'> | null,
  snapshot: Snapshot,
  restoredFrom?: number,
  description?: string,
  autosaved = false,
) {
  checkLive(key, snapshot)
  const nextRevision = (head?.revision ?? 0) + 1
  const fields = { key, revision: nextRevision, snapshot: normalizeSnapshot(snapshot) }
  await ctx.db.insert('layout_revisions', {
    ...fields,
    date: Date.now(),
    changes: changeSummary(head ? currentSnapshot(head.snapshot) : null, snapshot),
    ...(description && { description }),
    ...(autosaved && { autosaved }),
    ...(restoredFrom !== undefined && { restoredFrom }),
  })
  if (head) await ctx.db.replace('layout_live', head._id, fields)
  else await ctx.db.insert('layout_live', fields)
  return nextRevision
}

/** Edits this close together count as one entry in the history. */
const autosaveWindowMs = 10 * 60 * 1000

/**
 * Puts the engine's edits live as they are made. The last one wins. The history gets one Revision per stretch of work,
 * which grows with every save, and never touches one that was published by hand.
 */
export const saveLive = mutation({
  args: { key: layoutKey, snapshot: snapshotValidator },
  returns: v.number(),
  handler: async (ctx, args) => {
    const key = currentKey(args.key)
    const snapshot = currentSnapshot(args.snapshot)
    await admin(ctx)
    await checkUploads(ctx, snapshot)
    const head = await headFor(ctx, key)
    const latest = await ctx.db
      .query('layout_revisions')
      .withIndex('by_key_revision', (q) => q.eq('key', key))
      .order('desc')
      .first()
    if (!head || !latest?.autosaved || Date.now() - latest.date > autosaveWindowMs)
      return advance(ctx, key, head, snapshot, undefined, undefined, true)
    checkLive(key, snapshot)
    const fields = { key, revision: head.revision + 1, snapshot: normalizeSnapshot(snapshot) }
    await ctx.db.patch('layout_revisions', latest._id, { revision: fields.revision, snapshot: fields.snapshot })
    await ctx.db.replace('layout_live', head._id, fields)
    return fields.revision
  },
})

export const publish = mutation({
  args: {
    key: layoutKey,
    expectedDraft: v.number(),
    expectedHead: v.number(),
    description: v.optional(v.string()),
    confirmed: v.literal(true),
  },
  handler: async (ctx, { expectedDraft, expectedHead, description, ...args }) => {
    const key = currentKey(args.key)
    const owner = await admin(ctx)
    const [draft, head] = await Promise.all([draftFor(ctx, owner, key), headFor(ctx, key)])
    expectHead(head, expectedHead)
    expectDraft(draft, expectedDraft)
    if (!draft) fail('Save a draft first.')
    const note = description?.trim()
    if (note && note.length > 280) fail('Keep the revision description within 280 characters.')
    return advance(ctx, key, head, currentSnapshot(draft.snapshot), undefined, note)
  },
})

export const rollback = mutation({
  args: { key: layoutKey, revision: v.number(), expectedHead: v.number(), confirmed: v.literal(true) },
  handler: async (ctx, { revision: requested, expectedHead, ...args }) => {
    const key = currentKey(args.key)
    await admin(ctx)
    const head = await headFor(ctx, key)
    expectHead(head, expectedHead)
    if (!head || !Number.isSafeInteger(requested) || requested < 1 || requested >= head.revision)
      fail('Invalid rollback revision.')
    const previous = await ctx.db
      .query('layout_revisions')
      .withIndex('by_key_revision', (q) => q.eq('key', key).eq('revision', requested))
      .unique()
    if (!previous) fail('Revision unavailable.')
    return advance(ctx, key, head, currentSnapshot(previous.snapshot), requested)
  },
})

export const seedLayouts = internalMutation({
  args: {
    expectedDevUrl: v.optional(v.string()),
    resetDev: v.optional(v.boolean()),
    snapshots: v.object({
      main: snapshotValidator,
      experience: snapshotValidator,
      application: snapshotValidator,
      pet: snapshotValidator,
      personal: snapshotValidator,
      perspective: snapshotValidator,
    }),
  },
  handler: async (ctx, { snapshots, expectedDevUrl, resetDev }) => {
    if ((expectedDevUrl !== undefined || resetDev) && expectedDevUrl !== env.CONVEX_CLOUD_URL) {
      fail('DEV deployment URL mismatch.')
    }
    if (resetDev) {
      for (const table of ['layout_drafts', 'layout_revisions', 'layout_live'] as const) {
        for await (const row of ctx.db.query(table)) await ctx.db.delete(table, row._id)
      }
    }
    const seeded: LayoutKey[] = []
    const skipped: LayoutKey[] = []
    for (const key of [...scenes, 'perspective'] as const) {
      const head = await headFor(ctx, key)
      if (head) {
        skipped.push(key)
        continue
      }
      await advance(ctx, key, null, currentSnapshot(snapshots[key]))
      seeded.push(key)
    }
    return { seeded, skipped }
  },
})
