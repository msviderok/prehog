/// <reference types="vite/client" />

import { convexTest } from 'convex-test'
import { afterEach, expect, it, vi } from 'vite-plus/test'
import type { Layout, LayoutKey, Perspective, Snapshot } from '../engine-bridge/layout-types'
import { api, internal } from './_generated/api'
import { ensureUserExists } from './model/users'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
const publishing = api.layoutPublishing
const main: Layout = {
  scene: 'main',
  floor: { left: 5, right: 95, top: 60, bottom: 90 },
  spawn: { x: 10, y: 80 },
  elements: [
    {
      kind: 'asset',
      id: 'prop',
      routeId: 'route',
      asset: 'prop.png',
      x: -8,
      y: 0,
      scale: 1,
      stretchY: 1.3,
      opacity: 0.8,
      blur: 0.7,
      hue: 230,
      sepia: 1,
      repeat: 'both',
      tile: 40,
      flipX: true,
      brightness: 0.6,
      plane: 'floor',
      obstacle: { box: 'sprite' },
    },
    {
      kind: 'asset',
      id: 'block',
      routeId: 'route',
      asset: 'block.png',
      x: 25,
      y: 60,
      scale: 1,
      sizing: 'stretch',
      repeat: 'y',
      plane: 'floor',
      obstacle: { box: 'drawn', detached: true, rect: { x1: 25, y1: 60, x2: 30, y2: 65 } },
    },
    { kind: 'obstacle', id: 'box-1', x: 40, y: 70, width: 5, height: 4 },
    {
      kind: 'encounter',
      id: 'door',
      encounter: 'go-back',
      x: 10,
      y: 80,
      trigger: { x1: 9, x2: 11, y1: 79, y2: 81 },
    },
  ],
}
const perspective: Perspective = { far: { scale: 0.85 }, near: { scale: 1 } }
const publish = { key: 'main', expectedDraft: 1, expectedHead: 0, confirmed: true } as const
const save = { key: 'main', snapshot: main, expectedDraft: 0 } as const

async function setup() {
  const t = convexTest(schema, modules)
  const adminId = await t.run(async (ctx) => {
    const setupLayout = await ctx.db.insert('layout_live', { key: 'main', revision: 1, snapshot: main })
    await ensureUserExists(ctx, { clerkUserId: 'admin' })
    await ensureUserExists(ctx, { clerkUserId: 'visitor' })
    await ctx.db.delete('layout_live', setupLayout)
    const user = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q) => q.eq('externalId', 'admin'))
      .unique()
    return user!._id
  })
  vi.stubEnv('ADMIN_ID', adminId)
  return { t, admin: t.withIdentity({ subject: 'admin' }), visitor: t.withIdentity({ subject: 'visitor' }) }
}

afterEach(() => vi.unstubAllEnvs())

it('exposes live publicly and restricts each editor function to admins', async () => {
  const { t, admin, visitor } = await setup()
  for (const caller of [t, visitor]) {
    await expect(caller.query(publishing.state, { key: 'main' })).rejects.toThrow('Admin access required.')
    await expect(caller.query(publishing.history, { key: 'main' })).rejects.toThrow('Admin access required.')
    await expect(caller.mutation(publishing.saveDraft, save)).rejects.toThrow('Admin access required.')
    await expect(caller.mutation(publishing.publish, publish)).rejects.toThrow('Admin access required.')
    await expect(caller.mutation(publishing.saveLive, { key: 'main', snapshot: main })).rejects.toThrow(
      'Admin access required.',
    )
    await expect(
      caller.mutation(publishing.rollback, { key: 'main', expectedHead: 0, confirmed: true, revision: 1 }),
    ).rejects.toThrow('Admin access required.')
  }
  expect(await t.query(publishing.live, { key: 'main' })).toBeNull()
  await admin.mutation(publishing.saveDraft, save)
  await admin.mutation(publishing.publish, publish)
  expect(await t.query(publishing.live, { key: 'main' })).toEqual({ revision: 1, snapshot: main })
})

it('isolates drafts and heads by key and rejects stale versions', async () => {
  const { admin } = await setup()
  await admin.mutation(publishing.saveDraft, save)
  expect(await admin.query(publishing.state, { key: 'perspective' })).toEqual({ draft: null, head: 0 })
  await admin.mutation(publishing.saveDraft, { key: 'perspective', snapshot: perspective, expectedDraft: 0 })
  expect(await admin.query(publishing.state, { key: 'main' })).toMatchObject({ draft: { snapshot: main, version: 1 } })
  await expect(admin.mutation(publishing.saveDraft, save)).rejects.toThrow('Draft changed.')
  await expect(admin.mutation(publishing.publish, { ...publish, expectedDraft: 0 })).rejects.toThrow('Draft changed.')
  expect(await admin.query(publishing.live, { key: 'main' })).toBeNull()
  await admin.mutation(publishing.publish, publish)
  await expect(admin.mutation(publishing.publish, publish)).rejects.toThrow('Live revision changed.')
  expect(await admin.query(publishing.live, { key: 'perspective' })).toBeNull()
})

it('commits the Revision and live snapshot atomically under concurrent publish attempts', async () => {
  const { t, admin } = await setup()
  await admin.mutation(publishing.saveDraft, save)
  const attempts = await Promise.allSettled([
    admin.mutation(publishing.publish, publish),
    admin.mutation(publishing.publish, publish),
  ])
  expect(attempts.filter(({ status }) => status === 'fulfilled')).toHaveLength(1)
  const [revision, live] = await t.run(async (ctx) =>
    Promise.all([ctx.db.query('layout_revisions').unique(), ctx.db.query('layout_live').unique()]),
  )
  expect(revision).toMatchObject({ key: 'main', revision: 1, snapshot: main })
  expect(live).toMatchObject({ key: 'main', revision: 1, snapshot: main })
})

it('rolls back to a new Revision and rejects a stale rollback', async () => {
  const { admin } = await setup()
  await admin.mutation(publishing.saveDraft, save)
  await admin.mutation(publishing.publish, publish)
  const changed = { ...main, elements: [] }
  await admin.mutation(publishing.saveDraft, { ...save, expectedDraft: 1, snapshot: changed })
  await admin.mutation(publishing.publish, { ...publish, expectedDraft: 2, expectedHead: 1 })
  const rollback = { key: 'main', revision: 1, expectedHead: 2, confirmed: true } as const
  expect(await admin.mutation(publishing.rollback, rollback)).toBe(3)
  expect(await admin.query(publishing.live, { key: 'main' })).toEqual({ revision: 3, snapshot: main })
  expect(await admin.query(publishing.history, { key: 'main' })).toMatchObject([
    { revision: 3, restoredFrom: 1 },
    { revision: 2 },
    { revision: 1 },
  ])
  await expect(admin.mutation(publishing.rollback, rollback)).rejects.toThrow('Live revision changed.')
})

it('reads legacy Perspective anchors and strips Y when writing snapshots', async () => {
  const { t, admin } = await setup()
  const key = 'perspective' as const
  const legacy = { far: { y: 58, scale: 0.85 }, near: { y: 92, scale: 1 } }
  await t.run(async (ctx) => {
    const owner = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q) => q.eq('externalId', 'admin'))
      .unique()
    await ctx.db.insert('layout_live', { key, revision: 1, snapshot: legacy })
    await ctx.db.insert('layout_revisions', { key, revision: 1, date: 1, snapshot: legacy })
    await ctx.db.insert('layout_drafts', { key, owner: owner!._id, version: 1, updatedAt: 1, snapshot: legacy })
  })
  expect(await admin.query(publishing.live, { key })).toEqual({ revision: 1, snapshot: perspective })
  expect(await admin.query(publishing.state, { key })).toEqual({
    head: 1,
    draft: { version: 1, updatedAt: 1, snapshot: perspective },
  })
  expect(await admin.query(publishing.revision, { key, revision: 1 })).toEqual({ revision: 1, snapshot: perspective })
  expect(await admin.query(publishing.history, { key })).toEqual([
    { revision: 1, date: 1, summary: { kind: 'perspective', ...perspective } },
  ])
  expect(await admin.mutation(publishing.publish, { key, expectedDraft: 1, expectedHead: 1, confirmed: true })).toBe(2)
  expect(await admin.mutation(publishing.rollback, { key, revision: 1, expectedHead: 2, confirmed: true })).toBe(3)
  await admin.mutation(publishing.saveDraft, { key, snapshot: legacy, expectedDraft: 1 })
  const stored = await t.run(async (ctx) => ({
    live: await ctx.db.query('layout_live').unique(),
    draft: await ctx.db.query('layout_drafts').unique(),
    revisions: await ctx.db.query('layout_revisions').order('asc').collect(),
  }))
  expect(stored.live?.snapshot).toEqual(perspective)
  expect(stored.draft?.snapshot).toEqual(perspective)
  expect(stored.revisions.map(({ snapshot }) => snapshot)).toEqual([legacy, perspective, perspective])
})

it('paginates only the requested key with lightweight summaries', async () => {
  const { t, admin } = await setup()
  await t.run(async (ctx) => {
    for (let revision = 1; revision <= 32; revision++) {
      await ctx.db.insert('layout_revisions', { key: 'main', revision, date: revision, snapshot: main })
      await ctx.db.insert('layout_revisions', { key: 'perspective', revision, date: revision, snapshot: perspective })
    }
  })
  const page = await admin.query(publishing.history, { key: 'main' })
  expect(page.map(({ revision }) => revision)).toEqual(Array.from({ length: 30 }, (_, i) => 32 - i))
  expect(page[0]).toEqual({ revision: 32, date: 32, summary: { kind: 'layout', elementCount: 4 } })
  const next = await admin.query(publishing.history, { key: 'main', before: page[page.length - 1]!.revision })
  expect(next.map(({ revision }) => revision)).toEqual([2, 1])
})

it('validates snapshots while permitting scenery outside the Floor', async () => {
  const { admin } = await setup()
  await expect(
    admin.mutation(publishing.saveDraft, { ...save, snapshot: { ...main, spawn: { x: 0, y: 80 } } }),
  ).rejects.toThrow('Spawn must be inside')
  await expect(admin.mutation(publishing.saveDraft, { ...save, key: 'experience' })).rejects.toThrow('must match')
  await expect(
    admin.mutation(publishing.saveDraft, {
      ...save,
      snapshot: { ...main, elements: [{ ...main.elements[0]!, kind: 'unknown' }] } as unknown as Layout,
    }),
  ).rejects.toThrow()
  await expect(admin.mutation(publishing.saveDraft, save)).resolves.toMatchObject({ snapshot: main })
})

it('seeds each key once and skips an existing head', async () => {
  const { t } = await setup()
  const snapshots = {
    main,
    experience: { ...main, scene: 'experience' },
    application: { ...main, scene: 'application' },
    pet: { ...main, scene: 'pet' },
    personal: { ...main, scene: 'personal' },
    perspective,
  } satisfies Record<LayoutKey, Snapshot>
  const keys = Object.keys(snapshots)
  expect(await t.mutation(internal.layoutPublishing.seedLayouts, { snapshots })).toEqual({ seeded: keys, skipped: [] })
  expect(await t.mutation(internal.layoutPublishing.seedLayouts, { snapshots })).toEqual({ seeded: [], skipped: keys })
  const rows = await t.run((ctx) => ctx.db.query('layout_revisions').take(7))
  expect(rows.map(({ key, revision }) => [key, revision])).toEqual(keys.map((key) => [key, 1]))
})

it('guards DEV reset and replaces drafts, history and live Layouts together', async () => {
  const { t, admin } = await setup()
  const snapshots = {
    main,
    experience: { ...main, scene: 'experience' },
    application: { ...main, scene: 'application' },
    pet: { ...main, scene: 'pet' },
    personal: { ...main, scene: 'personal' },
    perspective,
  } satisfies Record<LayoutKey, Snapshot>
  vi.stubEnv('CONVEX_CLOUD_URL', 'https://layout-test.convex.cloud')
  await admin.mutation(publishing.saveDraft, save)
  await admin.mutation(publishing.publish, publish)
  await expect(
    t.mutation(internal.layoutPublishing.seedLayouts, {
      snapshots,
      resetDev: true,
      expectedDevUrl: 'https://other.convex.cloud',
    }),
  ).rejects.toThrow('DEV deployment URL mismatch.')
  expect(await admin.query(publishing.state, { key: 'main' })).toMatchObject({ head: 1, draft: { version: 1 } })
  expect(
    await t.mutation(internal.layoutPublishing.seedLayouts, {
      snapshots,
      resetDev: true,
      expectedDevUrl: 'https://layout-test.convex.cloud',
    }),
  ).toEqual({ seeded: Object.keys(snapshots), skipped: [] })
  expect(await admin.query(publishing.state, { key: 'main' })).toEqual({ head: 1, draft: null })
  expect(await admin.query(publishing.history, { key: 'main' })).toHaveLength(1)
})

it('records a trimmed optional note and server-derived counts only on the published scope', async () => {
  const { admin } = await setup()
  await admin.mutation(publishing.saveDraft, save)
  await admin.mutation(publishing.publish, publish)
  await admin.mutation(publishing.saveDraft, {
    ...save,
    expectedDraft: 1,
    snapshot: { ...main, elements: [], spawn: { x: 20, y: 75 } },
  })
  const args = { ...publish, expectedHead: 1, expectedDraft: 2 }
  await expect(admin.mutation(publishing.publish, { ...args, description: 'a'.repeat(281) })).rejects.toThrow('280')
  await admin.mutation(publishing.publish, { ...args, description: '  Clear the path  ' })
  const rows = await admin.query(publishing.history, { key: 'main' })
  expect(rows[0]).toMatchObject({ revision: 2, description: 'Clear the path', changes: '4 removed · spawn' })
  expect(rows[1]).not.toHaveProperty('description')
  expect(await admin.query(publishing.history, { key: 'perspective' })).toEqual([])
  expect(await admin.query(publishing.live, { key: 'main' })).not.toHaveProperty('description')
})

it('guards a restore with the draft version and live head in one draft write', async () => {
  const { admin } = await setup()
  await admin.mutation(publishing.saveDraft, save)
  await admin.mutation(publishing.publish, publish)
  const restore = { ...save, expectedDraft: 1, expectedHead: 1, snapshot: { ...main, elements: [] } }
  await expect(admin.mutation(publishing.saveDraft, { ...restore, expectedHead: 0 })).rejects.toThrow(
    'Live revision changed',
  )
  await admin.mutation(publishing.saveDraft, restore)
  await expect(admin.mutation(publishing.saveDraft, restore)).rejects.toThrow('Draft changed')
  expect(await admin.query(publishing.live, { key: 'main' })).toEqual({ revision: 1, snapshot: main })
  expect(await admin.query(publishing.history, { key: 'main' })).toHaveLength(1)
})

it('saves edits live and keeps one Revision per stretch of work', async () => {
  const { admin } = await setup()
  await admin.mutation(publishing.saveDraft, save)
  await admin.mutation(publishing.publish, publish)
  const moved = (x: number) => ({ ...main, spawn: { ...main.spawn, x } })
  expect(await admin.mutation(publishing.saveLive, { key: 'main', snapshot: moved(11) })).toBe(2)
  expect(await admin.mutation(publishing.saveLive, { key: 'main', snapshot: moved(12) })).toBe(3)
  expect(await admin.query(publishing.live, { key: 'main' })).toEqual({ revision: 3, snapshot: moved(12) })
  expect((await admin.query(publishing.history, { key: 'main' })).map(({ revision }) => revision)).toEqual([3, 1])
  expect(await admin.query(publishing.revision, { key: 'main', revision: 1 })).toEqual({ revision: 1, snapshot: main })
})
