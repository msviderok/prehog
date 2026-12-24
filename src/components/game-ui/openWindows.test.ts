import { describe, expect, it } from 'vite-plus/test'
import { clampToScreen, freeSpot, openWindows } from './openWindows'

const screen = { width: 1200, height: 800 }
const size = { width: 360, height: 480 }

describe('clampToScreen', () => {
  it('pulls windows back from every side', () => {
    expect(clampToScreen({ x: -500, y: -500 }, size, screen)).toEqual({ x: 12, y: 12 })
    expect(clampToScreen({ x: 5000, y: 5000 }, size, screen)).toEqual({ x: 828, y: 308 })
    expect(clampToScreen({ x: 100, y: 100 }, size, screen)).toEqual({ x: 100, y: 100 })
  })

  it('keeps the title bar on screens smaller than the window', () => {
    expect(clampToScreen({ x: 50, y: 50 }, size, { width: 300, height: 300 })).toEqual({ x: 12, y: 12 })
  })
})

describe('freeSpot', () => {
  it('starts in the middle, then goes next to what is there', () => {
    const first = { ...freeSpot(size, [], screen), ...size }
    expect(first).toMatchObject({ x: 420, y: 160 })
    const second = { ...freeSpot(size, [first], screen), ...size }
    expect(second).toMatchObject({ x: 800, y: 160 })
    expect(freeSpot(size, [first, second], screen)).toEqual({ x: 40, y: 160 })
  })

  it('never hides a window completely', () => {
    const small = { width: 500, height: 600 }
    const first = { ...freeSpot(size, [], small), ...size }
    expect(freeSpot(size, [first], small)).not.toEqual({ x: first.x, y: first.y })
  })
})

describe('openWindows', () => {
  it('raises and forgets', () => {
    openWindows.raise('a')
    openWindows.raise('b')
    expect(openWindows.isFront('b')).toBe(true)
    openWindows.raise('a')
    expect([openWindows.layer('b'), openWindows.layer('a')]).toEqual([0, 1])
    openWindows.remove('a')
    expect(openWindows.has('a')).toBe(false)
    expect(openWindows.isFront('b')).toBe(true)
    openWindows.remove('b')
  })
})
