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
    const prefs = createEncounterPrefs(() => storage, memoryStorage)
    expect(prefs.closet()).toBe(false)
    prefs.toggleCloset()
    prefs.markSeen('experience')

    const reloaded = createEncounterPrefs(() => storage, memoryStorage)
    expect(reloaded.closet()).toBe(true)
    expect(reloaded.seen('experience')).toBe(true)
    expect(reloaded.seen('application')).toBe(false)
    reloaded.toggleCloset()
    expect(createEncounterPrefs(() => storage, memoryStorage).closet()).toBe(false)
  })

  it('hides tips one by one and remembers them in the next tab', () => {
    const lasting = memoryStorage()
    const prefs = createEncounterPrefs(memoryStorage, () => lasting)
    prefs.hideTip('wardrobe')
    expect([prefs.tipHidden('wardrobe'), prefs.tipHidden('wardrobe2')]).toEqual([true, false])

    const nextTab = createEncounterPrefs(memoryStorage, () => lasting)
    expect([nextTab.tipHidden('wardrobe'), nextTab.tipHidden('drawboard')]).toEqual([true, false])
    nextTab.hideTip('drawboard')
    expect(createEncounterPrefs(memoryStorage, () => lasting).tipHidden('wardrobe')).toBe(true)
    nextTab.showAllTips()
    expect(nextTab.tipHidden('drawboard')).toBe(false)
    expect(createEncounterPrefs(memoryStorage, () => lasting).tipHidden('wardrobe')).toBe(false)
  })

  it('brings the tips back for visitors who hid all of them at once, and survives a broken list', () => {
    const tab = memoryStorage()
    const lasting = memoryStorage()
    tab.setItem('prehog:encounter:tipsOff', '1')
    lasting.setItem('prehog:hidden-tips', '{oops')
    const prefs = createEncounterPrefs(
      () => tab,
      () => lasting,
    )
    expect(prefs.tipHidden('wardrobe')).toBe(false)
    expect(tab.getItem('prehog:encounter:tipsOff')).toBe(null)
  })

  it('uses in-memory preferences when storage access or operations throw', () => {
    const denied = () => {
      throw new Error('Storage blocked')
    }
    for (const storage of [denied, () => ({ ...memoryStorage(), getItem: denied, setItem: denied })]) {
      const prefs = createEncounterPrefs(storage, storage)
      expect(prefs.tipHidden('wardrobe')).toBe(false)
      prefs.hideTip('wardrobe')
      prefs.toggleCloset()
      prefs.markSeen('wardrobe')
      expect([prefs.tipHidden('wardrobe'), prefs.tipHidden('wardrobe2')]).toEqual([true, false])
      expect(prefs.closet()).toBe(true)
      expect(prefs.seen('wardrobe')).toBe(true)
      expect(prefs.seen('wardrobe2')).toBe(false)
      prefs.toggleCloset()
      expect(prefs.closet()).toBe(false)
    }
  })
})
