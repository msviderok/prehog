// The small phone in the paw, for every skin and every look. About 35 s, needs the dev server.
import { checks, launch, open, shot } from './harness.mjs'
const { ok, run } = checks()
const browser = await launch()
const SKINS = ['hog', 'dyno', 'robohog', 'spidey', 'ghost']
const LOOKS = ['ihog', 'hog', 'post', 'hawk']
const paw = (page) => page.evaluate(() => { const me = document.querySelector('[data-me]'), svg = me.querySelector('.hog-paw'); const s = getComputedStyle(svg); return { state: me.dataset.phone, visible: s.visibility, y: new DOMMatrix(s.transform).f, steps: getComputedStyle(me).getPropertyValue('--anim-steps').trim() } })
const around = async (page, name) => { const b = await page.locator('[data-me]').boundingBox(); await page.screenshot({ path: shot(name), clip: { x: Math.max(0, b.x - 10), y: Math.max(0, b.y - 10), width: b.width + 20, height: b.height + 20 } }) }
const parts = Object.fromEntries(SKINS.map((skin, index) => [skin, async () => {
  const page = await open(browser, { width: 1440, height: 900, scene: 'tour', guest: true, look: { skin: index, hat: 3 } })
  ok(`${skin}: in the pocket at first`, (await paw(page)).visible === 'hidden')
  await around(page, `paw-${skin}-away`)
  await page.key('p', 500)
  const down = await paw(page)
  ok(`${skin}: in the paw`, down.visible === 'visible' && down.state === 'down' && down.y === 0, down)
  await around(page, `paw-${skin}`)
  if (skin === 'hog') for (const look of LOOKS.slice(1)) {
    await page.evaluate((look) => { document.querySelector('[data-me] .hog-paw').dataset.look = look }, look); await page.waitForTimeout(60)
    await around(page, `paw-look-${look}`)
  }
  await page.key('p', 400)
  ok(`${skin}: away again`, (await paw(page)).visible === 'hidden')
  for (let i = 0; i < 60; i++) {
    const off = await page.evaluate(() => { const c = (e) => { const r = e.getBoundingClientRect(); return r.x + r.width / 2 }; return c(document.querySelector('.stage-sign .paper')) - c(document.querySelector('[data-me]')) })
    if (Math.abs(off) < 40) break
    const key = off > 0 ? 'd' : 'a'
    await page.keyboard.down(key); await page.waitForTimeout(Math.min(900, Math.max(60, Math.abs(off) * 1.4))); await page.keyboard.up(key); await page.waitForTimeout(80)
  }
  await page.waitForTimeout(200); await page.keyboard.press('e')
  await page.locator('.hog-phone .camera').waitFor(); await page.waitForTimeout(330)
  const up = await paw(page)
  await page.screenshot({ path: shot(`paw-${skin}-scan`), clip: { x: 380, y: 560, width: 420, height: 320 } })
  ok(`${skin}: up to scan`, up.state === 'up' && up.y < -15, up)
  await page.locator('.hog-phone .page h1').waitFor(); await page.waitForTimeout(300)
  ok(`${skin}: down to read`, (await paw(page)).y === 0)
  ok(`${skin}: no errors`, !page.errors.length, page.errors.slice(0, 3))
  await page.close()
}]))
await run(browser, parts)
