import { expect, it, vi } from 'vite-plus/test'
import { HAT_INDEX } from './constants'
import { createGuest } from './guest'

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  } as Storage
}

it('remembers the pass and the outfit for the next visit', () => {
  const storage = memoryStorage()
  const first = createGuest(() => storage)
  expect(first.hasPass()).toBe(false)
  first.takePass()
  first.saveLook({ skin: 1, hat: 3 })

  const second = createGuest(() => storage)
  expect(second.hasPass()).toBe(true)
  expect(second.look()).toEqual({ skin: 1, hat: 3 })
  expect(second.visitorId()).toBe(first.visitorId())
  second.end()
  expect(createGuest(() => storage).hasPass()).toBe(false)
})

it('hands the outfit over once, even when two callers ask at the same time', async () => {
  const guest = createGuest(memoryStorageOnce())
  guest.saveLook({ skin: 2, hat: 5 })
  const save = vi.fn(async () => {})
  expect(await Promise.all([guest.claimLook(save), guest.claimLook(save)])).toEqual([
    { skin: 2, hat: 5 },
    { skin: 2, hat: 5 },
  ])
  expect(await guest.claimLook(save)).toBeUndefined()
  expect(save).toHaveBeenCalledTimes(1)
})

it('keeps the outfit when saving it fails', async () => {
  const guest = createGuest(memoryStorageOnce())
  guest.saveLook({ skin: 2, hat: 5 })
  await expect(guest.claimLook(() => Promise.reject(new Error('offline')))).rejects.toThrow('offline')
  expect(guest.look()).toEqual({ skin: 2, hat: 5 })
})

it('ignores outfits that do not exist or are not for guests', () => {
  const storage = memoryStorage()
  const guest = createGuest(() => storage)
  for (const look of ['nonsense', '{}', '{"skin":99,"hat":0}', JSON.stringify({ skin: 0, hat: HAT_INDEX.admin })]) {
    storage.setItem('prehog:guest-look', look)
    expect(guest.look()).toBeUndefined()
  }
})

it('still works for this visit when storage is blocked', () => {
  const guest = createGuest(() => {
    throw new Error('blocked')
  })
  guest.takePass()
  guest.saveLook({ skin: 1, hat: 1 })
  expect(guest.hasPass()).toBe(true)
  expect(guest.look()).toEqual({ skin: 1, hat: 1 })
})

function memoryStorageOnce() {
  const storage = memoryStorage()
  return () => storage
}
