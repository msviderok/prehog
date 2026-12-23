import { launch, open, out } from './harness.mjs'
const phone = { width: 390, height: 844, touch: true, dpr: 2 }
const b = await launch()
const step = async (p, id) => { for (let i = 0; i < 30; i++) { if (await p.evaluate((id) => document.querySelector(`.marker[data-layout-id="encounter-${id}"]`).dataset.collided === '1', id)) return true; await p.keyboard.down('ArrowDown'); await p.waitForTimeout(35); await p.keyboard.up('ArrowDown'); await p.waitForTimeout(60) } }
const log = (k, v) => console.log(k, JSON.stringify(v))
await Promise.all([
  (async () => { // markers offscreen, will-change, clicks
    const p = await open(b, { x: 31 })
    log('offscreen', await p.evaluate(() => { const m = [...document.querySelectorAll('.marker')]; return { off: m.filter(e => e.dataset.offscreen === '1').length, offLocked: m.filter(e => e.dataset.offscreen === '1' && e.dataset.disabled !== undefined).length, allHidden: m.filter(e => e.dataset.offscreen === '1').every(e => getComputedStyle(e.querySelector('.marker-stage')).display === 'none'), onShown: m.filter(e => e.dataset.offscreen === '0').every(e => getComputedStyle(e.querySelector('.marker-stage')).display !== 'none') } }))
    log('click-through', await p.evaluate(() => { const s = document.querySelector('[data-side=first] > svg').getBoundingClientRect(); return [.2, .5, .8].map(f => { const e = document.elementFromPoint(s.x + s.width / 2, s.y + s.height * f); return !e?.closest('[data-marquee]') }) }))
    await p.locator('.sign-switcher button').nth(4).click()
    log('focus after click', await p.evaluate(() => document.activeElement.tagName))
    await p.keyboard.press('Space')
    log('still 5 after Space', await p.evaluate(() => document.querySelector('[data-tall]').dataset.variant))
    await p.reload(); await p.locator('[data-tall]').first().waitFor({ state: 'attached' }); await p.waitForTimeout(2500)
    log('after reload', await p.evaluate(() => [document.querySelector('[data-tall]').dataset.variant, document.querySelector('.sign-switcher').matches(':popover-open')]))
    log('errors', p.errors)
  })(),
  (async () => { // guest flow at the wardrobe: Q toggles word, E opens the dialog
    const p = await open(b, { x: 29.5 }); await step(p, 'wardrobe'); await p.waitForTimeout(900)
    await p.screenshot({ path: out('full-wardrobe-lit.png') })
    await p.keyboard.press('q'); await p.waitForTimeout(700)
    log('Q', await p.evaluate(() => [...document.querySelectorAll('[data-tall] > svg')].map(e => e.getAttribute('aria-label'))))
    await p.keyboard.press('e'); await p.waitForTimeout(2500)
    log('E opens', await p.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map(e => e.innerText.slice(0, 40))))
    log('switcher over dialog', await p.locator('.sign-switcher button').first().click({ timeout: 2000 }).then(() => p.evaluate(() => [document.querySelector('[data-tall]').dataset.variant, document.querySelectorAll('[role=dialog]').length])))
    log('errors', p.errors)
  })(),
  (async () => { // locked marker: E opens sign-in; reduced motion
    const p = await open(b, { x: 15.9, reducedMotion: 'reduce' }); await step(p, 'experience'); await p.waitForTimeout(500)
    log('reduced: running animations', await p.evaluate(() => document.getAnimations().filter(a => a.effect?.target?.closest?.('.marker-stage,[data-marquee]')).length))
    await p.screenshot({ path: out('full-reduced-motion.png') })
    await p.keyboard.press('e'); await p.waitForTimeout(1500)
    log('E on locked', await p.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map(e => e.innerText.slice(0, 60))))
    log('errors', p.errors)
  })(),
  (async () => { // coarse pointer invariants
    const p = await open(b, { x: 31.5, ...phone })
    log('coarse', await p.evaluate(() => ({ assetWillChange: getComputedStyle(document.querySelector('[data-layout-id=sign_wardrobe]')).willChange, tallSignFilters: [...document.querySelectorAll('[data-tall] *')].filter(e => getComputedStyle(e).filter !== 'none').length, idleSignAnimations: document.getAnimations().filter(a => a.effect?.target?.closest?.('[data-tall]')).length, switcher: (r => [r.left, r.right])(document.querySelector('.sign-switcher').getBoundingClientRect()) })))
    log('errors', p.errors)
  })(),
])
await b.close()
