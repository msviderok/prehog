import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

const { play } = vi.hoisted(() => ({ play: vi.fn() }))
vi.mock('@/audio', () => ({ SOUNDS: { effects: { scanLock: { play } } } }))

import { phone } from './phone'
import { FOUND_MS, LOOK_MS, scan } from './scan'
import { scanned } from './scanned'

const code = (stage: 'stage1' | 'stage2' | 'stage3') => ({ stage, years: ['2016'], domain: 'hoglet.dev' })

beforeEach(() => {
  vi.useFakeTimers()
  play.mockClear()
  phone.block(false)
})
afterEach(() => {
  phone.close()
  vi.useRealTimers()
})

it('looks for the code, has it, and opens its site', () => {
  scan.start(code('stage1'))
  expect([phone.route().app, scan.code()?.stage, scan.found()]).toEqual(['scan', 'stage1', false])
  vi.advanceTimersByTime(LOOK_MS)
  expect(scan.found()).toBe(true)
  expect(play).toHaveBeenCalledOnce()
  expect(scanned.has('stage1')).toBe(false)
  vi.advanceTimersByTime(FOUND_MS)
  expect(phone.route()).toEqual({ app: 'browser', stage: 'stage1' })
  expect([scanned.has('stage1'), scan.busy(), scan.code()]).toEqual([true, false, undefined])
})

it.each([0, LOOK_MS + 10])('forgets about it when the phone is put away after %i ms', (ms) => {
  scan.start(code('stage2'))
  vi.advanceTimersByTime(ms)
  phone.close()
  expect([scan.busy(), scan.found(), scan.code()]).toEqual([false, false, undefined])
  vi.runAllTimers()
  expect([phone.isOpen(), scanned.has('stage2')]).toEqual([false, false])
})

it('a second try is not cut short by the first one', () => {
  scan.start(code('stage2'))
  vi.advanceTimersByTime(LOOK_MS - 50)
  phone.close()
  scan.start(code('stage3'))
  vi.advanceTimersByTime(60)
  expect(scan.found()).toBe(false)
  phone.close()
})

it('opens a site it has read before at once, one step from the street', () => {
  scanned.add('stage1')
  phone.open({ app: 'map' })
  phone.close()
  scan.start(code('stage1'))
  expect(phone.route()).toEqual({ app: 'browser', stage: 'stage1' })
  expect(phone.depth()).toBe(2)
  expect(play).not.toHaveBeenCalled()
})
