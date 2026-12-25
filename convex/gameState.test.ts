/// <reference types="vite/client" />

import { convexTest } from 'convex-test'
import { expect, it } from 'vite-plus/test'
import { PHONES_COUNT } from '../src/lib/constants'
import { paintPlayer } from '../src/routes/_authed/-components/paintPlayer'
import { sceneGeometry } from '../src/routes/_authed/-components/scene-geometry'
import { layouts, perspective } from '../scripts/layout-seed'
import { api, internal } from './_generated/api'
import { ensureUserExists } from './model/users'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])

it('replicates vertical-only movement to another Player and clears Y on Scene change', async () => {
  const t = convexTest(schema, modules)
  await t.mutation(internal.layoutPublishing.seedLayouts, { snapshots: { ...layouts, perspective } })
  const senderId = await t.run(async (ctx) => {
    await ensureUserExists(ctx, { clerkUserId: 'sender' })
    await ensureUserExists(ctx, { clerkUserId: 'observer' })
    const sender = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q) => q.eq('externalId', 'sender'))
      .unique()
    return sender!._id
  })
  const sender = t.withIdentity({ subject: 'sender' })
  const observer = t.withIdentity({ subject: 'observer' })
  await sender.mutation(api.gameState.setScene, { scene: 'application', x: 2 })
  expect((await observer.mutation(api.gameState.getInitialState, { userId: senderId })).y).toBeNull()

  await sender.mutation(api.gameState.sendMyBatch, {
    batch: [
      { type: 'move', x: 10, y: 68, t: 0 },
      { type: 'move', x: 10, y: 77, t: 50 },
    ],
  })
  const { batch } = await observer.query(api.gameState.getPlayerBatch, { userId: senderId })
  expect(batch.map(({ x, y }) => ({ x, y }))).toEqual([
    { x: 10, y: 68 },
    { x: 10, y: 77 },
  ])

  const geometry = sceneGeometry({ ...layouts.application, elements: [] }, perspective, {})
  const styles = new Map<string, string>()
  const target = { style: { setProperty: (key: string, value: string) => styles.set(key, value) } }
  const scene = { worldUnitY: 10.8, playerHalfHeight: 150 / 10.8, geometry }
  for (const { x, y } of batch) {
    const point = geometry.move({ x, y: y ?? geometry.spawn().y }, { x: 0, y: 0 })
    paintPlayer(target, target, point, '192px', scene)
    expect(styles.get('--tx')).toBe('192px')
    expect(styles.get('--depth')).toBe(String(geometry.depth(y!).order))
    expect(styles.get('--ty')).toBe(
      `calc(${(y! - scene.playerHalfHeight) * scene.worldUnitY}px - var(--hop-lift, 0px))`,
    )
  }

  expect(await observer.mutation(api.gameState.getInitialState, { userId: senderId })).toMatchObject({ x: 10, y: 77 })

  await sender.mutation(api.gameState.updateMyPosition, { x: 10, y: 80 })
  expect(await observer.mutation(api.gameState.getInitialState, { userId: senderId })).toMatchObject({ x: 10, y: 80 })
  await sender.mutation(api.gameState.setScene, { scene: 'main', x: 10 })
  expect(await observer.mutation(api.gameState.getInitialState, { userId: senderId })).toMatchObject({ y: null })
})

it('shows other Players the phone, and puts it away on Scene change', async () => {
  const t = convexTest(schema, modules)
  await t.mutation(internal.layoutPublishing.seedLayouts, { snapshots: { ...layouts, perspective } })
  const ownerId = await t.run(async (ctx) => {
    await ensureUserExists(ctx, { clerkUserId: 'owner' })
    await ensureUserExists(ctx, { clerkUserId: 'observer' })
    const owner = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q) => q.eq('externalId', 'owner'))
      .unique()
    return owner!._id
  })
  const owner = t.withIdentity({ subject: 'owner' })
  const observer = t.withIdentity({ subject: 'observer' })
  const seen = () => observer.query(api.gameState.getPlayerGameState, { userId: ownerId })

  // Everybody starts with the first one, also those who played before there were phones.
  expect((await owner.query(api.gameState.getMyInitialState, {})).phone).toBe(0)
  await owner.mutation(api.gameState.updatePhone, { phone: 2 })
  await owner.mutation(api.gameState.setPhoneOut, { out: true })
  expect(await seen()).toMatchObject({ phone: 2, phoneOut: true })
  expect((await observer.query(api.gameState.getMyInitialState, {})).phone).toBe(0)

  await owner.mutation(api.gameState.setScene, { scene: 'application', x: 2 })
  expect(await seen()).toMatchObject({ phone: 2, phoneOut: false })

  for (const phone of [-1, PHONES_COUNT, 1.5])
    await expect(owner.mutation(api.gameState.updatePhone, { phone })).rejects.toThrow()
  await expect(t.mutation(api.gameState.setPhoneOut, { out: true })).rejects.toThrow()
})
