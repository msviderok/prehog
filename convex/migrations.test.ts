/// <reference types="vite/client" />

import { convexTest } from 'convex-test'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { layouts, perspective } from '../scripts/layout-seed'
import { api, internal } from './_generated/api'
import { ensureUserExists } from './model/users'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
const old = {
  ...layouts.experience,
  scene: 'tour' as const,
  elements: layouts.experience.elements.map((element) =>
    element.kind === 'asset' && element.routeId === '/_authed/experience/'
      ? { ...element, routeId: '/_authed/tour/' }
      : element,
  ),
}
/** A picture of the old scene that was pasted into another one. */
const pasted = { ...layouts.main, elements: [...layouts.main.elements, { ...old.elements[0]!, id: 'pasted' }] }

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

/** What is in the database when this version is deployed. */
async function before() {
  const t = convexTest(schema, modules)
  const { userId, stateId } = await t.run(async (ctx) => {
    await ctx.db.insert('layout_live', { key: 'main', revision: 1, snapshot: pasted })
    await ctx.db.insert('layout_live', { key: 'tour', revision: 45, snapshot: old })
    await ctx.db.insert('layout_live', { key: 'perspective', revision: 1, snapshot: perspective })
    for (let revision = 1; revision <= 45; revision++)
      await ctx.db.insert('layout_revisions', { key: 'tour', revision, date: revision, snapshot: old })
    await ensureUserExists(ctx, { clerkUserId: 'player' })
    const user = (await ctx.db.query('users').first())!
    await ctx.db.insert('layout_drafts', { owner: user._id, key: 'tour', version: 3, updatedAt: 1, snapshot: old })
    await ctx.db.patch('game_user_state', user.gameUserStateId, {
      scene: 'tour',
      lastKnownXPosition: { main: 7, tour: 34 },
    })
    await ctx.db.insert('game_user_last_known_x', { userId: user._id, scene: 'tour', x: 34 })
    await ctx.db.insert('game_user_last_known_x', { userId: user._id, scene: 'main', x: 7 })
    return { userId: user._id, stateId: user.gameUserStateId }
  })
  vi.stubEnv('ADMIN_ID', userId)
  const migrate = async () => {
    await t.mutation(internal.migrations.renameTourScene, {})
    await t.finishAllScheduledFunctions(vi.runAllTimers)
  }
  const everything = () =>
    t.run(async (ctx) => ({
      live: await ctx.db.query('layout_live').collect(),
      revisions: await ctx.db.query('layout_revisions').collect(),
      drafts: await ctx.db.query('layout_drafts').collect(),
      states: await ctx.db.query('game_user_state').collect(),
      positions: await ctx.db.query('game_user_last_known_x').collect(),
    }))
  return { t, player: t.withIdentity({ subject: 'player' }), userId, stateId, migrate, everything }
}

it('renames the scene in all five tables, and does nothing the second time', async () => {
  const { migrate, everything } = await before()
  await migrate()
  const after = await everything()

  expect(JSON.stringify(after)).not.toMatch(/"tour"|_authed\/tour/)
  expect(after.live.find(({ key }) => key === 'experience')).toMatchObject({
    revision: 45,
    snapshot: layouts.experience,
  })
  expect(after.revisions.map(({ key, revision }) => [key, revision])).toEqual(
    Array.from({ length: 45 }, (_, index) => ['experience', index + 1]),
  )
  expect(after.drafts).toMatchObject([{ key: 'experience', version: 3, snapshot: layouts.experience }])
  expect(after.states).toMatchObject([{ scene: 'experience', lastKnownXPosition: { main: 7, experience: 34 } }])
  expect(after.positions.map(({ scene, x }) => [scene, x])).toEqual([
    ['experience', 34],
    ['main', 7],
  ])

  await migrate()
  expect(await everything()).toEqual(after)
})

it('reads and writes rows under the new name before they had their turn', async () => {
  const { t, player, userId, migrate, everything } = await before()
  expect(await t.query(api.layoutPublishing.live, { key: 'experience' })).toEqual({
    revision: 45,
    snapshot: layouts.experience,
  })
  expect(await player.query(api.gameState.currentScene, {})).toEqual({ scene: 'experience', lastKnownXPosition: 34 })
  expect((await player.query(api.gameState.getMyInitialState, {})).scene).toBe('experience')
  expect(await player.query(api.gameState.getLastKnownXPositions, {})).toEqual({ experience: 34, main: 7 })
  expect(await player.query(api.gameState.getPlayerGameState, { userId })).toMatchObject({
    scene: 'experience',
    lastKnownXPosition: { main: 7, experience: 34 },
  })

  // They walk out, come back and save the layout.
  await player.mutation(api.gameState.setScene, { scene: 'main', x: 40 })
  const revision = await player.mutation(api.layoutPublishing.saveLive, {
    key: 'experience',
    snapshot: layouts.experience,
  })
  expect(revision).toBe(46)

  await migrate()
  const after = await everything()
  expect(JSON.stringify(after)).not.toMatch(/"tour"|_authed\/tour/)
  expect(after.live.filter(({ key }) => key === 'experience')).toMatchObject([{ revision: 46 }])
  expect(after.revisions).toHaveLength(46)
  expect(after.states).toMatchObject([{ scene: 'main', lastKnownXPosition: { main: 7, experience: 40 } }])
  expect(after.positions.filter(({ scene }) => scene === 'experience')).toMatchObject([{ x: 40 }])
})

it('understands a tab that still has the old version', async () => {
  const { t, player, migrate } = await before()
  await migrate()
  await player.mutation(api.gameState.setScene, { scene: 'main', x: 40 })
  await player.mutation(api.gameState.setScene, { scene: 'tour', x: 8 })
  expect((await player.query(api.gameState.currentScene, {})).scene).toBe('experience')
  expect((await t.query(api.layoutPublishing.live, { key: 'tour' }))?.revision).toBe(45)
})
