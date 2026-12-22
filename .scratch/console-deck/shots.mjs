// node shots.mjs [filter]. Every screen, in every state. Chats and calls run on the mock of ../handheld-and-tablet.
import { launch, open } from '../handheld-and-tablet/harness.mjs'
export const out = (name) => new URL(`verification/${name}`, import.meta.url).pathname
export const SCREENS = {
  'slim-680x860': { width: 680, height: 860 }, 'slim-560x900': { width: 560, height: 900 }, 'slim-320x568': { width: 320, height: 568 },
  'tablet-768x1024-mouse': { width: 768, height: 1024 }, 'tablet-768x1024-touch': { width: 768, height: 1024, touch: true }, 'tablet-820x1180-touch': { width: 820, height: 1180, touch: true }, 'tablet-1024x1366-touch': { width: 1024, height: 1366, touch: true },
  'phone-390x844': { width: 390, height: 844, touch: true, dpr: 2 }, 'phone-375x667': { width: 375, height: 667, touch: true, dpr: 2 }, 'phone-320x568': { width: 320, height: 568, touch: true, dpr: 2 },
}
if (process.argv[1].endsWith('shots.mjs')) {
  const filter = process.argv[2] ?? '', only = process.argv[3]
  const browser = await launch()
  await Promise.all(Object.entries(SCREENS).filter(([n]) => n.includes(filter)).map(async ([name, screen]) => {
    const p = await open(browser, screen), wait = (ms = 600) => p.waitForTimeout(ms)
    const shot = (n) => p.screenshot({ path: out(`${name}-${n}.png`) })
    await shot('1-console')
    if (only !== '1') {
      await p.locator('.deck-controls .ink-button').first().click(); await wait(); await shot('2-list')
      await p.locator('.person', { hasText: 'Marta' }).first().click(); await wait(800); await shot('3-chat')
      await p.getByRole('button', { name: /^Call / }).click(); await wait()
      await p.evaluate(() => __mock.set((s) => ({ activeCall: { ...s.activeCall, status: 'in-progress', startedAt: Date.now() - 83000, myAudio: true, theirAudio: true } })))
      await wait(); await p.getByRole('button', { name: 'Shrink below the street' }).click(); await wait(); await shot('4-chat-and-call')
      await p.locator('.open-window[data-kind=chat]').getByRole('button', { name: 'Close' }).click(); await wait(); await shot('5-call')
    }
    console.log(name, p.errors.slice(0, 3)); await p.context().close()
  }))
  await browser.close()
}
