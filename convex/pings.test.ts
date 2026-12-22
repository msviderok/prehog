/// <reference types="vite/client" />

import { convexTest } from 'convex-test'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { api } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
const START = new Date('2026-01-01T12:00:00Z').getTime()
const guest = { clientKey: 'abcd1234-guest', scene: 'main' as const }
const recruiter = { subject: 'r', name: 'Max Hog', email: 'max@posthog.com', emailVerified: true }

let telegram: ReturnType<typeof vi.fn<typeof fetch>>
const texts = () => telegram.mock.calls.map(([, init]) => (JSON.parse(String(init?.body)) as { text: string }).text)
const later = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: START })
  vi.stubEnv('TG_BOT_TOKEN', 'token')
  vi.stubEnv('TG_BOT_CHAT_ID', 'chat')
  telegram = vi.fn(async () => new Response('{"ok":true}'))
  vi.stubGlobal('fetch', telegram)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('lets a guest ping once a minute and says how long is left', async () => {
  const t = convexTest(schema, modules)
  expect(await t.action(api.users.pingAdmin, guest)).toEqual({ ok: true })
  expect(texts()).toEqual(['🔔 Ping!\nGuest abcd\nIn the "main" scene'])

  later(18)
  expect(await t.action(api.users.pingAdmin, guest)).toEqual({ ok: false, reason: 'cooldown', retryAfter: 42 })
  later(42)
  expect(await t.action(api.users.pingAdmin, guest)).toEqual({ ok: true })
  expect(telegram).toHaveBeenCalledTimes(2)
})

it('caps guests who keep making up new keys', async () => {
  const t = convexTest(schema, modules)
  for (let i = 0; i < 20; i++) {
    expect(await t.action(api.users.pingAdmin, { clientKey: `made-up-key-${i}` })).toEqual({ ok: true })
  }
  expect(await t.action(api.users.pingAdmin, { clientKey: 'made-up-key-20' })).toMatchObject({ reason: 'cooldown' })
  // Someone signed in still gets through.
  expect(await t.withIdentity(recruiter).action(api.users.pingAdmin, guest)).toEqual({ ok: true })
  await expect(t.action(api.users.pingAdmin, { clientKey: 'x\nfake line' })).rejects.toThrow()
})

it('takes the name and email of a signed-in user from their session', async () => {
  const t = convexTest(schema, modules)
  const max = t.withIdentity(recruiter)
  expect(await max.action(api.users.pingAdmin, { clientKey: 'first-key' })).toEqual({ ok: true })
  expect(texts()).toEqual(['🔔 Ping!\nMax Hog <max@posthog.com>\n⭐ @posthog.com'])
  // A new client key does not get them another ping.
  expect(await max.action(api.users.pingAdmin, { clientKey: 'other-key' })).toMatchObject({ reason: 'cooldown' })

  await t
    .withIdentity({ ...recruiter, subject: 'f', emailVerified: false })
    .action(api.users.pingAdmin, { clientKey: 'first-key' })
  expect(texts()[1]).toContain('not verified')
})

it('announces a verified @posthog.com arrival once per half hour, and nobody else', async () => {
  const t = convexTest(schema, modules)
  const max = t.withIdentity(recruiter)
  expect(await max.action(api.users.announceArrival, {})).toEqual({ ok: true })
  expect(await max.action(api.users.announceArrival, {})).toMatchObject({ reason: 'cooldown' })
  // The automatic message doesn't use up the button.
  expect(await max.action(api.users.pingAdmin, guest)).toEqual({ ok: true })
  later(30 * 60)
  expect(await max.action(api.users.announceArrival, {})).toEqual({ ok: true })
  telegram.mockClear()

  expect(await t.action(api.users.announceArrival, {})).toBeNull()
  for (const identity of [
    { ...recruiter, subject: 'a', email: 'max@example.com' },
    { ...recruiter, subject: 'b', email: 'max@notposthog.com' },
    { ...recruiter, subject: 'c', emailVerified: false },
  ]) {
    expect(await t.withIdentity(identity).action(api.users.announceArrival, {})).toBeNull()
  }
  expect(telegram).not.toHaveBeenCalled()
})

it('gives the ping back when Telegram fails, and says so when it is not set up', async () => {
  const t = convexTest(schema, modules)
  telegram.mockResolvedValueOnce(new Response('nope', { status: 500 }))
  expect(await t.action(api.users.pingAdmin, guest)).toEqual({ ok: false, reason: 'failed' })
  expect(await t.action(api.users.pingAdmin, guest)).toEqual({ ok: true })

  vi.stubEnv('TG_BOT_TOKEN', '')
  expect(await t.action(api.users.pingAdmin, guest)).toEqual({ ok: false, reason: 'not_configured' })
})

it('gives guests the walking settings without letting them edit', async () => {
  const t = convexTest(schema, modules)
  expect(await t.query(api.touchPhysics.get, {})).toEqual({ settings: null, canEdit: false })
  expect(await t.withIdentity({ subject: 'no-user-yet' }).query(api.touchPhysics.get, {})).toMatchObject({
    canEdit: false,
  })
})
