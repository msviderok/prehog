import { v } from 'convex/values'
import {
  env,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type QueryCtx,
  type MutationCtx,
} from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import * as Users from './model/users'
import { draftInput, fail, floorSettings, validateDraft } from './hallPublishingFields'
import { historyPageSize, isUploadUrl, sameDraft, type Draft } from '../engine-bridge/publishing'

async function admin(ctx: QueryCtx) {
  const user = await Users.getCurrentUser(ctx).catch(() => fail('Admin access required.'))
  if (user._id !== env.ADMIN_ID) fail('Admin access required.')
  return user._id
}

function draftFor(ctx: QueryCtx, owner: Id<'users'>) {
  return ctx.db
    .query('hall_drafts')
    .withIndex('by_owner', (q) => q.eq('owner', owner))
    .unique()
}

function headFor(ctx: QueryCtx) {
  return ctx.db
    .query('hall_live')
    .withIndex('by_scene', (q) => q.eq('scene', 'personal'))
    .unique()
}

function uploadFor(ctx: QueryCtx, digest: string) {
  return ctx.db
    .query('hall_uploads')
    .withIndex('by_digest', (q) => q.eq('digest', digest))
    .unique()
}

function draftSummary({ version, updatedAt, snapshot }: Doc<'hall_drafts'>): Draft {
  return { version, updatedAt, material: snapshot.material, ...(snapshot.credit && { credit: snapshot.credit }) }
}

function expectDraft(draft: Doc<'hall_drafts'> | null, expected: number) {
  if ((draft?.version ?? 0) !== expected) fail('Draft changed. Load the latest draft and try again.')
}

function expectHead(head: Doc<'hall_live'> | null, expected: number) {
  if ((head?.revision ?? 0) !== expected) fail('Live revision changed. Review the latest revision and try again.')
}

export const live = query({
  args: {},
  handler: async (ctx) => (await headFor(ctx))?.floor ?? null,
})

export const state = query({
  args: {},
  handler: async (ctx) => {
    const owner = await admin(ctx)
    const [draft, head] = await Promise.all([draftFor(ctx, owner), headFor(ctx)])
    return {
      uploadConfigured: !!env.UPLOADTHING_TOKEN,
      draft: draft && draftSummary(draft),
      head: head?.revision ?? 0,
    }
  },
})

export const history = query({
  args: { before: v.optional(v.number()) },
  handler: async (ctx, { before }) => {
    await admin(ctx)
    if (before !== undefined && (!Number.isSafeInteger(before) || before < 1)) fail('Invalid revision.')
    const revisions = await ctx.db
      .query('hall_revisions')
      .withIndex('by_revision', (q) => (before === undefined ? q : q.lt('revision', before)))
      .order('desc')
      .take(historyPageSize)
    return revisions.map(({ revision, date, restoredFrom }) => ({
      revision,
      date,
      ...(restoredFrom !== undefined && { restoredFrom }),
    }))
  },
})

export const load = query({
  args: { version: v.number() },
  handler: async (ctx, { version }) => {
    const draft = await draftFor(ctx, await admin(ctx))
    expectDraft(draft, version)
    if (!draft) fail('Save a draft first.')
    return { draft: draftSummary(draft), floor: draft.snapshot.floor }
  },
})

// The Node action authorizes before inspecting any bytes or contacting storage.
export const authorizeSave = internalQuery({
  args: { expectedDraft: v.number() },
  handler: async (ctx, { expectedDraft }) => {
    const draft = await draftFor(ctx, await admin(ctx))
    expectDraft(draft, expectedDraft)
    return null
  },
})

export const reserveUpload = internalMutation({
  args: { digest: v.string(), lease: v.string(), expectedDraft: v.number() },
  handler: async (ctx, { digest, lease, expectedDraft }) => {
    const owner = await admin(ctx)
    expectDraft(await draftFor(ctx, owner), expectedDraft)
    const upload = await uploadFor(ctx, digest)
    if (upload?.state.kind === 'ready') return false
    const now = Date.now()
    if (upload?.state.kind === 'pending' && upload.state.expires > now) {
      fail('This image is already uploading. Try saving again shortly.')
    }
    const state = { kind: 'pending' as const, lease, expires: now + 11 * 60 * 1000 }
    if (upload) await ctx.db.patch('hall_uploads', upload._id, { state })
    else await ctx.db.insert('hall_uploads', { digest, state })
    return true
  },
})

export const finishUpload = internalMutation({
  args: {
    digest: v.string(),
    lease: v.string(),
    result: v.union(v.null(), v.object({ url: v.string(), key: v.string() })),
  },
  handler: async (ctx, { digest, lease, result }) => {
    await admin(ctx)
    const upload = await uploadFor(ctx, digest)
    if (!upload || upload.state.kind !== 'pending' || upload.state.lease !== lease)
      fail('Upload expired. Try saving again.')
    if (!result) await ctx.db.delete('hall_uploads', upload._id)
    else {
      if (!isUploadUrl(result.url) || new URL(result.url).pathname !== '/f/' + result.key) fail('Upload failed.')
      await ctx.db.patch('hall_uploads', upload._id, { state: { kind: 'ready', ...result } })
    }
  },
})

export const save = internalMutation({
  args: { input: draftInput, expectedDraft: v.number(), digest: v.optional(v.string()) },
  handler: async (ctx, { input, digest, expectedDraft }) => {
    const owner = await admin(ctx)
    const draft = await draftFor(ctx, owner)
    expectDraft(draft, expectedDraft)
    validateDraft(input)
    const upload = digest && (await uploadFor(ctx, digest))
    if (input.credit && (!upload || upload.state.kind !== 'ready')) fail('Selected image has not uploaded.')
    if (!input.credit && digest !== undefined) fail('Invalid bundled material.')
    if (draft && sameDraft(draft.snapshot, input) && draft.snapshot.digest === digest) return draftSummary(draft)
    const asset =
      upload && upload.state.kind === 'ready'
        ? { kind: 'upload' as const, url: upload.state.url }
        : { kind: 'bundled' as const, name: input.material.name }
    const snapshot = {
      ...input,
      ...(digest !== undefined && { digest }),
      floor: { settings: floorSettings(input.material), asset },
    }
    const fields = { owner, version: expectedDraft + 1, updatedAt: Date.now(), snapshot }
    if (draft) await ctx.db.patch('hall_drafts', draft._id, fields)
    else await ctx.db.insert('hall_drafts', fields)
    return { version: fields.version, updatedAt: fields.updatedAt, ...input }
  },
})

async function advance(
  ctx: MutationCtx,
  head: Doc<'hall_live'> | null,
  snapshot: Doc<'hall_revisions'>['snapshot'],
  restoredFrom?: number,
) {
  const revision = (head?.revision ?? 0) + 1
  await ctx.db.insert('hall_revisions', {
    revision,
    date: Date.now(),
    snapshot,
    ...(restoredFrom !== undefined && { restoredFrom }),
  })
  const live = { scene: 'personal' as const, revision, floor: snapshot.floor }
  if (head) await ctx.db.patch('hall_live', head._id, live)
  else await ctx.db.insert('hall_live', live)
  return revision
}

export const publish = mutation({
  args: { input: draftInput, expectedDraft: v.number(), expectedHead: v.number(), confirmed: v.literal(true) },
  handler: async (ctx, { input, expectedDraft, expectedHead }) => {
    const owner = await admin(ctx)
    const [draft, head] = await Promise.all([draftFor(ctx, owner), headFor(ctx)])
    expectHead(head, expectedHead)
    expectDraft(draft, expectedDraft)
    if (!draft) fail('Save a draft first.')
    validateDraft(input)
    if (!sameDraft(input, draft.snapshot)) fail('Save the current material and credits before publishing.')
    return advance(ctx, head, draft.snapshot)
  },
})

export const rollback = mutation({
  args: { revision: v.number(), expectedHead: v.number(), confirmed: v.literal(true) },
  handler: async (ctx, { revision, expectedHead }) => {
    await admin(ctx)
    const head = await headFor(ctx)
    expectHead(head, expectedHead)
    if (!head || !Number.isSafeInteger(revision) || revision < 1 || revision >= head.revision)
      fail('Invalid rollback revision.')
    const previous = await ctx.db
      .query('hall_revisions')
      .withIndex('by_revision', (q) => q.eq('revision', revision))
      .unique()
    if (!previous) fail('Revision unavailable.')
    return advance(ctx, head, previous.snapshot, revision)
  },
})
