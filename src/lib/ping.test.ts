import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { createPing } from './ping'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('goes from sent to a countdown and back to ready', async () => {
  const ping = createPing()
  const request = vi.fn(async () => ({ ok: true }) as const)
  const sending = ping.send(request)
  expect(ping.status()).toBe('sending')
  await sending
  expect([ping.status(), ping.noted()]).toEqual(['sent', true])

  await vi.advanceTimersByTimeAsync(6000)
  expect([ping.status(), ping.noted(), ping.secondsLeft()]).toEqual(['cooldown', false, 54])
  await ping.send(request)
  expect(request).toHaveBeenCalledTimes(1)
  expect(ping.noted()).toBe(true)

  await vi.advanceTimersByTimeAsync(54_000)
  expect([ping.status(), ping.secondsLeft()]).toEqual(['idle', 0])
})

it('follows the wait time the server gives', async () => {
  const ping = createPing()
  await ping.send(async () => ({ ok: false, reason: 'cooldown', retryAfter: 12 }))
  expect([ping.status(), ping.secondsLeft()]).toEqual(['cooldown', 12])
})

it('can be tried again right after an error, a missing setup or a lost connection', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const ping = createPing()
  await ping.send(() => Promise.reject(new Error('nope')))
  expect(ping.status()).toBe('failed')
  await ping.send(async () => ({ ok: false, reason: 'not_configured' }))
  expect(ping.status()).toBe('not_configured')
  const stuck = ping.send(() => new Promise(() => {}))
  await vi.advanceTimersByTimeAsync(15_000)
  await stuck
  expect(ping.status()).toBe('failed')
  await vi.advanceTimersByTimeAsync(5000)
  expect(ping.status()).toBe('idle')
})
