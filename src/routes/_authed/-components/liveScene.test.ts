import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { ConvexHttpClient } from 'convex/browser'

const decoded: string[] = []
let broken: string | undefined

class FakeImage {
  src = ''
  decode() {
    decoded.push(this.src)
    return this.src === broken ? Promise.reject(new Error('404')) : Promise.resolve()
  }
}

const asset = (url: string, extra = {}) => ({
  kind: 'asset',
  id: url,
  routeId: 'x',
  asset: 'x',
  upload: { url, width: 1, height: 1 },
  ...extra,
})
const elements = [asset('a.png'), asset('b.png'), asset('b.png'), asset('off.png', { disabled: true })]
const live = async (key: string) =>
  ({ revision: 1, snapshot: key === 'perspective' ? { far: 1 } : { scene: key, elements } }) as never
const http = { query: vi.fn(async (_: unknown, args: { key: string }) => live(args.key)) }

async function fresh() {
  vi.resetModules()
  return import('./liveScene')
}

beforeEach(() => {
  decoded.length = 0
  broken = undefined
  http.query.mockClear()
  vi.stubGlobal('Image', FakeImage)
})

describe('scene warming', () => {
  it('waits for each picture the layout shows, once, and skips disabled ones', async () => {
    const { warmScene } = await fresh()
    const warm = warmScene('experience', () => undefined, live)
    await warm.loaded
    expect(decoded).toEqual(['a.png', 'b.png'])
    expect(warm.progress).toEqual([2, 2])
  })

  it('serves a warmed scene to the route without asking the server again', async () => {
    const { warmScene, loadScene } = await fresh()
    await warmScene('experience', () => undefined, live).loaded
    const loaded = await loadScene({ convexHttpClient: http as unknown as ConvexHttpClient }, 'experience')
    expect(loaded.revisions.layout.snapshot.scene).toBe('experience')
    expect(http.query).not.toHaveBeenCalled()
  })

  it('is not ready until the scene code is in', async () => {
    const { warmScene } = await fresh()
    let codeIn!: () => void
    let ready = false
    const { loaded } = warmScene('pet', () => new Promise<void>((resolve) => (codeIn = resolve)), live)
    void loaded.then(() => (ready = true))
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(ready).toBe(false)
    codeIn()
    await loaded
  })

  it('starts over after a failure', async () => {
    const { warmScene } = await fresh()
    await expect(warmScene('pet', () => Promise.reject(new Error('offline')), live).loaded).rejects.toThrow('offline')
    await expect(warmScene('pet', () => undefined, live).loaded).resolves.toBeTruthy()
  })

  it('still opens the scene when one picture is broken', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    broken = 'a.png'
    const { warmScene } = await fresh()
    await expect(warmScene('main', () => undefined, live).loaded).resolves.toBeTruthy()
  })
})
