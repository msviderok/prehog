// The stage card on a tall screen, the Jump button next to the corner phone, and the Engine app. About 20 s.
import { checks, launch, open, shot } from './harness.mjs'
const { ok, run } = checks()
const browser = await launch()
const box = (page, sel) => page.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].find((e) => e.getBoundingClientRect().width); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }, sel)
await run(browser, {
  card: async () => {
    const page = await open(browser, { width: 390, height: 844, scene: 'tour', guest: true, x: 14, touch: true })
    // Walk until the card of a stage shows up.
    let card
    for (let i = 0; i < 14 && !card; i++) {
      await page.keyboard.down('d'); await page.waitForTimeout(350); await page.keyboard.up('d'); await page.waitForTimeout(500)
      card = await box(page, '[data-slot="popover-content"]')
    }
    await page.waitForTimeout(500)
    card = await box(page, '[data-slot="popover-content"]')
    await page.screenshot({ path: shot('app-tall-card') })
    ok('the card fits the screen', card && card.l >= 0 && card.r <= 390, card)
    await page.close()
  },
  jump: async () => {
    const page = await open(browser, { width: 1180, height: 820, scene: 'tour', guest: true, x: 60, touch: true })
    await page.touchscreen.tap(400, 400)
    await page.waitForTimeout(400)
    const [jump, corner] = [await box(page, '.tc [aria-label="Jump"]'), await box(page, '.hog-corner')]
    await page.screenshot({ path: shot('app-jump') })
    ok('Jump sits above the corner phone', jump && corner && jump.b <= corner.t, [jump, corner])
    await page.close()
  },
  engine: async () => {
    const page = await open(browser, { width: 1440, height: 900, guest: true })
    await page.evaluate(async () => {
      const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => n.includes('/game-ui/engine.ts')) ?? '/src/components/game-ui/engine.ts'
      const { engine } = await import(/* @vite-ignore */ url)
      engine.offer(() => { window.__entered = { out: document.querySelector('.hog-phone').hasAttribute('data-out') }; engine.setOpen(true) })
    })
    await page.key('p', 900)
    await page.screenshot({ path: shot('app-engine') })
    ok('the app is on the phone', await box(page, '[data-key="engine"], .hog-phone [aria-label="Engine"]'))
    await page.locator('.hog-phone button', { hasText: 'Engine' }).click()
    await page.waitForTimeout(700)
    ok('it starts with the phone away', (await page.evaluate(() => window.__entered)) && !(await page.out()), await page.evaluate(() => window.__entered))
    await page.key('p', 600)
    ok('no phone while the engine is open', !(await page.out()))
    ok('no errors', !page.errors.length, page.errors.slice(0, 3))
    await page.close()
  },
})
