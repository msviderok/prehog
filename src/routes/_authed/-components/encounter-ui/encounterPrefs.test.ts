import { describe, expect, it } from 'vitest'
import { createEncounterPrefs } from './encounterPrefs'

function memoryStorage(): Storage {
  const entries = new Map<string, string>()
  return {
    get length() {
      return entries.size
    },
    key: (index) => Array.from(entries.keys())[index] ?? null,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value)
    },
    removeItem: (key) => {
      entries.delete(key)
    },
    clear: () => entries.clear(),
  }
}

describe('encounter preferences', () => {
  it('persists toggles and tracks each node within the tab session', () => {
    const storage = memoryStorage()
    const prefs = createEncounterPrefs(() => storage)
    expect(prefs.closet()).toBe(false)
    prefs.toggleCloset()
    prefs.hideTips()
    prefs.markSeen('experience')

    const reloaded = createEncounterPrefs(() => storage)
    expect(reloaded.closet()).toBe(true)
    expect(reloaded.tipsOff()).toBe(true)
    expect(reloaded.seen('experience')).toBe(true)
    expect(reloaded.seen('application')).toBe(false)
    reloaded.toggleCloset()
    expect(createEncounterPrefs(() => storage).closet()).toBe(false)
    expect(createEncounterPrefs(() => memoryStorage()).tipsOff()).toBe(false)
  })

  it('uses in-memory preferences when storage access or operations throw', () => {
    const denied = () => {
      throw new Error('Storage blocked')
    }
    for (const storage of [denied, () => ({ ...memoryStorage(), getItem: denied, setItem: denied })]) {
      const prefs = createEncounterPrefs(storage)
      expect(prefs.tipsOff()).toBe(false)
      prefs.hideTips()
      prefs.toggleCloset()
      prefs.markSeen('wardrobe')
      expect(prefs.tipsOff()).toBe(true)
      expect(prefs.closet()).toBe(true)
      expect(prefs.seen('wardrobe')).toBe(true)
      expect(prefs.seen('wardrobe2')).toBe(false)
      prefs.toggleCloset()
      expect(prefs.closet()).toBe(false)
    }
  })
})
