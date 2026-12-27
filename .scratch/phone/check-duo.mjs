// The Doo-Oh: folds for sites, on the right. Parts: list, scan, engine, calm, small, plain. ~40 s side by side.
import { checks, launch, open, shot } from './harness.mjs'
const { ok, run } = checks()
const browser = await launch()
const phase = (page) => page.evaluate(() => document.querySelector('.duo')?.dataset.phase)
const until = (page, want) => page.waitForFunction((w) => document.querySelector('.duo')?.dataset.phase === w, want, { timeout: 6000 })
const stages = ['stage1', 'stage2', 'stage3', 'stage4']
/** Stops the fold at a share of its way, takes a picture, and lets it go on. */
const freeze = async (page, share, name) => {
  await page.waitForFunction(() => document.querySelector('.cover')?.getAnimations().length)
  await page.evaluate((s) => { const a = document.querySelector('.cover').getAnimations()[0]; a.pause(); a.currentTime = (a.effect.getTiming().delay ?? 0) + a.effect.getTiming().duration * s }, share)
  await page.screenshot({ path: shot(name) })
  await page.evaluate(() => document.querySelector('.cover').getAnimations()[0].play())
}
const errors = (page) => { const e = [...new Set(page.errors)].filter((x) => !/UNAUTHENTICATED|WebSocket/.test(x)); ok('no errors', !e.length, e.map((x) => x.slice(0, 300))) }
await run(browser, {
  list: async () => {
    const page = await open(browser, { width: 1440, height: 900, phone: 10, scanned: stages })
    await page.key('p', 700)
    const box = await page.locator('.hog-phone').boundingBox()
    ok('closed: 471 x 660', Math.round(box.width) === 471 && Math.round(box.height) === 660, box)
    ok('starts on the dock', (await page.at()) === 'chats', await page.at())
    await page.screenshot({ path: shot('duo-home') })
    await page.locator('.dock [data-key=chats]').click(); await page.waitForTimeout(500); await page.screenshot({ path: shot('duo-chats') })
    await page.locator('.front [data-key=chin-home]').click(); await page.waitForTimeout(200)
    await page.locator('.dock [data-key=browser]').click(); await page.waitForTimeout(400); await page.screenshot({ path: shot('duo-list') })
    ok('the list is on the small screen', (await phase(page)) === 'closed')
    await page.locator('.front [data-key=stage2]').click(); await freeze(page, 0.36, 'duo-3d-a'); await freeze(page, 0.62, 'duo-3d-b'); await until(page, 'open'); await page.waitForTimeout(300)
    await page.screenshot({ path: shot('duo-open') })
    const big = await page.locator('.inner').first().boundingBox()
    ok('open: 922 x 660, its right side stays', Math.round(big.width) === 922 && Math.abs(big.x + big.width - box.x - box.width) < 2 && Math.abs(big.y - box.y) < 2, [box, big])
    ok('the page has the keys', (await page.at()) === 'page', await page.at())
    const top = () => page.evaluate(() => document.querySelector('.inner .hb-scroller').scrollTop)
    await page.key('s', 400); ok('S scrolls', (await top()) > 0, await top())
    ok('no top bar buttons twice', (await page.locator('.inner .hb-toolbar .hb-nb').count()) === 0 && (await page.locator('.rail button').count()) === 4)
    await page.locator('.rail [data-tip=Settings]').click(); await page.waitForTimeout(200); await page.screenshot({ path: shot('duo-settings') })
    await page.locator('.hb-settings .hb-setrow').nth(1).click(); await page.key('Escape', 200)
    ok('Esc closes the menu first', !(await page.locator('.hb-settings').count()) && (await phase(page)) === 'open')
    await page.waitForTimeout(600); await page.screenshot({ path: shot('duo-dark') })
    await page.locator('.rail [data-tip=Settings]').click(); await page.locator('.hb-settings .hb-setrow').nth(1).click(); await page.key('Escape', 200)
    await page.locator('.inner .hb-newtab-btn').click(); await page.waitForTimeout(200); await page.keyboard.type('pm'); await page.waitForTimeout(150)
    ok('letters in the address are letters', (await page.locator('.hb-omni input').inputValue()).endsWith('pm'), await page.locator('.hb-omni input').inputValue())
    await page.key('Escape', 200); ok('Esc leaves the address', (await phase(page)) === 'open')
    await page.locator('.inner .hb-tab').first().click(); await page.waitForTimeout(150)
    const link = page.locator('.inner .hb-scroller a').last(); await link.click(); await page.waitForTimeout(400)
    const url = await page.locator('.hb-omni input').inputValue()
    await page.locator('.inner [data-key=chin-back]').click(); await page.waitForTimeout(300)
    ok('Back goes back a page', (await page.locator('.hb-omni input').inputValue()) !== url && (await phase(page)) === 'open', url)
    await page.locator('.inner [data-key=chin-back]').click(); await freeze(page, 0.5, 'duo-3d-close'); await until(page, 'closed'); await page.waitForTimeout(300)
    ok('and then folds to the list', (await page.out()) && (await page.at()) === 'stage2', await page.at())
    ok('nothing stays behind', !(await page.locator('.inner .hb-win').count()))
    await page.locator('.front [data-key=stage3]').click(); await page.waitForTimeout(200); await page.key('Escape', 900)
    ok('can change its mind halfway', (await phase(page)) === 'closed' && (await page.out()), await phase(page))
    await page.locator('.front [data-key=stage3]').click(); await until(page, 'open'); await page.waitForTimeout(200)
    await page.locator('.edge .power').click({ position: { x: 12, y: 30 } }); await page.waitForTimeout(250); await page.screenshot({ path: shot('duo-away') }); await page.waitForTimeout(800)
    ok('the side button folds it and puts it away', !(await page.out()) && (await phase(page)) === 'closed')
    await page.key('p'); await until(page, 'open'); ok('comes back open', await page.out())
    await page.locator('.inner [data-key=chin-home]').click(); await until(page, 'closed')
    await page.locator('.edge .louder').click({ position: { x: 30, y: 2 } }); ok('volume up', await page.evaluate(() => localStorage.getItem('prehog:sound') === 'on'))
    await page.locator('.edge .quieter').click({ position: { x: 30, y: 2 } }); ok('volume down', await page.evaluate(() => localStorage.getItem('prehog:sound') === 'off'))
    await page.locator('.edge .shutter').click({ position: { x: 9, y: 30 } }); await page.waitForTimeout(300); ok('no code here: shows the list', (await page.locator('.front [data-key=stage1]').count()) === 1)
    errors(page)
  },
  scan: async () => {
    const page = await open(browser, { width: 1440, height: 900, phone: 11, scene: 'tour', guest: true, engine: false })
    const at = await page.evaluate(() => window.dispatchEvent(new CustomEvent('prehog:teleport', { detail: 'encounter-stage2', cancelable: true })))
    await page.waitForTimeout(1500); await page.key('e', 0)
    await until(page, 'open').catch(() => {}); await page.waitForTimeout(500)
    ok('scanning a sign unfolds it', (await phase(page)) === 'open', [at, await phase(page), page.url()])
    await page.screenshot({ path: shot('duo-right') })
    ok('no monitor', !(await page.locator('.hb-f1').count()))
    await page.key('Escape', 1200); ok('Back puts it away', !(await page.out()) && (await phase(page)) === 'closed')
    await page.key('p', 700); ok('and it starts at home again', (await page.locator('.front .home').count()) === 1); await page.screenshot({ path: shot('duo-white-home') })
    await page.key('Escape', 500); await page.evaluate(() => window.dispatchEvent(new CustomEvent('prehog:teleport', { detail: 'encounter-stage2', cancelable: true }))); await page.waitForTimeout(1500); await page.key('p', 700)
    await page.locator('.edge .shutter').click({ position: { x: 12, y: 30 } }); await until(page, 'open').catch(() => {}); ok('Camera Control scans the sign', (await phase(page)) === 'open', [await phase(page), await page.out(), await page.locator('.front .screen').innerText()])
    errors(page)
  },
  engine: async () => {
    const page = await open(browser, { width: 1440, height: 900, phone: 11, guest: true, engine: true, scanned: stages })
    await page.goto(page.url() + '?engine'); await page.locator('.tb').waitFor(); await page.waitForTimeout(4000)
    await page.key('p', 700); await page.locator('.hog-phone [data-key=browser]').click(); await page.waitForTimeout(300)
    await page.locator('.front [data-key=stage1]').click(); await until(page, 'open'); await page.waitForTimeout(400)
    await page.locator('.tb [aria-label="Debug tools"]').click(); await page.waitForTimeout(500); ok('no switches left', !(await page.locator('[slot=debug]').getByRole('button', { name: /Cartoon|Realistic|Opens/ }).count()))
    await page.waitForTimeout(800); await page.screenshot({ path: shot('duo-engine') })
    const [b, f] = [await page.locator('.inner').first().boundingBox(), await page.locator('[data-game-frame]').boundingBox()]
    ok('engine: open inside the frame', (await phase(page)) === 'open' && b.x >= f.x - 2 && b.x + b.width <= f.x + f.width && b.y >= f.y && b.y + b.height <= f.y + f.height, [b, f])
    errors(page)
  },
  calm: async () => {
    const page = await open(browser, { width: 1440, height: 900, phone: 10, scanned: stages, reducedMotion: 'reduce' })
    await page.key('p', 400); await page.locator('.dock [data-key=browser]').click(); await page.waitForTimeout(200); await page.locator('.front [data-key=stage1]').click()
    await until(page, 'open'); ok('reduced motion: no fold', !(await page.evaluate(() => document.querySelector('.cover').getAnimations().length)))
    await page.key('Escape', 300); ok('and closes', (await phase(page)) === 'closed'); errors(page)
  },
  small: async () => {
    const page = await open(browser, { width: 1100, height: 700, phone: 11, scanned: stages })
    await page.key('p', 700); await page.locator('.dock [data-key=browser]').click(); await page.waitForTimeout(300)
    await page.locator('.front [data-key=stage1]').click();
    await until(page, 'open'); await page.waitForTimeout(500); await page.screenshot({ path: shot('duo-small') })
    await page.locator('.inner [data-key=chin-back]').click(); await until(page, 'closed');
    const b = await page.locator('.inner').first().boundingBox(); ok('fits a smaller window', b.x > 0 && b.y > 0 && b.x + b.width < 1100 && b.y + b.height < 700, b)
    errors(page)
  },
  plain: async () => {
    for (const [width, height] of [[390, 844], [844, 390]]) {
      const page = await open(browser, { width, height, phone: 10, scanned: stages, touch: height > width })
      await page.key('p', 700); ok(`${width}x${height}: a plain phone`, (await page.out()) && !(await page.locator('.duo').count()))
      await page.locator('.hog-phone [data-key=browser]').click(); await page.waitForTimeout(300); await page.locator('.hog-phone [data-key=stage1]').click(); await page.waitForTimeout(600)
      ok('with the simple browser', (await page.locator('.hog-phone .address').count()) === 1); await page.screenshot({ path: shot(`duo-plain-${width}`) })
      errors(page)
    }
  },
})
