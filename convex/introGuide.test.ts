/// <reference types="vite/client" />

import { convexTest } from 'convex-test'
import { expect, it } from 'vite-plus/test'
import { api } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
const mainLayout = {
  key: 'main' as const,
  revision: 1,
  snapshot: {
    scene: 'main' as const,
    floor: { left: 5, right: 95, top: 60, bottom: 90 },
    spawn: { x: 10, y: 80 },
    elements: [],
  },
}

it('stores and reads guest intro & tour progress by visitorId', async () => {
  const t = convexTest(schema, modules)
  const visitorId = 'guest-visitor-1'

  expect(await t.query(api.introGuide.get, { visitorId })).toEqual({
    introSeen: false,
    tourStatus: 'idle',
    tourTrack: 'quick',
    tourStep: 'experience',
  })

  await t.mutation(api.introGuide.save, {
    visitorId,
    introSeen: true,
    tourStatus: 'active',
    tourTrack: 'full',
    tourStep: 'application',
  })

  expect(await t.query(api.introGuide.get, { visitorId })).toEqual({
    introSeen: true,
    tourStatus: 'active',
    tourTrack: 'full',
    tourStep: 'application',
  })
})

it('merges guest visitor progress into the signed-in user on claimVisitor', async () => {
  const t = convexTest(schema, modules)
  await t.run((ctx) => ctx.db.insert('layout_live', mainLayout))

  const visitorId = 'guest-visitor-upgrade'
  await t.mutation(api.introGuide.save, {
    visitorId,
    introSeen: true,
    tourStatus: 'active',
    tourTrack: 'full',
    tourStep: 'phone',
  })

  const signedIn = t.withIdentity({ subject: 'clerk-user-1' })
  await signedIn.mutation(api.users.ensureCurrent, { clerkUserId: 'clerk-user-1' })
  await signedIn.mutation(api.introGuide.claimVisitor, { visitorId })

  expect(await signedIn.query(api.introGuide.get, {})).toEqual({
    introSeen: true,
    tourStatus: 'active',
    tourTrack: 'full',
    tourStep: 'phone',
  })
  // Guest record is cleaned up after claiming.
  expect(await t.query(api.introGuide.get, { visitorId })).toEqual({
    introSeen: false,
    tourStatus: 'idle',
    tourTrack: 'quick',
    tourStep: 'experience',
  })
})

it('does not take somebody it does not know yet for a new visitor', async () => {
  expect(await convexTest(schema, modules).query(api.introGuide.get, {})).toBeNull()
})
