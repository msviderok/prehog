// The kept pair: both words on both walls, Q at each wardrobe, idle cost, locked marker.
import { launch, open, out } from './harness.mjs'
const b = await launch()
const log = (k, v) => console.log(k, JSON.stringify(v))
const step = async (p, id) => { for (let i = 0; i < 30; i++) { if (await p.evaluate((id) => document.querySelector(`.marker[data-layout-id="encounter-${id}"]`).dataset.collided === '1', id)) return true; await p.keyboard.down('ArrowDown'); await p.waitForTimeout(35); await p.keyboard.up('ArrowDown'); await p.waitForTimeout(60) } return false }
const state = (p) => p.evaluate(() => [...document.querySelectorAll('[data-tall]')].map(e => ({ side: e.dataset.side, lit: e.classList.contains('lit'), label: e.querySelector('svg').getAttribute('aria-label'), shown: [...new Set([...e.querySelectorAll('.turn')].filter(t => getComputedStyle(t).visibility === 'visible').map(t => t.dataset.word))], glyphs: [...e.querySelectorAll('.turn')].filter(t => getComputedStyle(t).visibility === 'visible').map(t => t.textContent).join('') })))
for (const [x, id, side, name] of [[31, 'wardrobe', 'first', 'left-5-lightbox'], [61, 'wardrobe2', 'second', 'right-4-banner']]) {
  for (const closet of [false, true]) {
    const p = await open(b, { x, dpr: 2, session: closet ? { 'prehog:encounter:closet': '1' } : {} })
    const box = await p.locator(`[data-side=${side}] > svg`).boundingBox()
    const clip = { x: Math.max(0, box.x - 150), y: Math.max(0, box.y - 40), width: box.width + 300, height: box.height + 80 }
    await p.screenshot({ path: out(`shots/final-${name}-${closet ? 'Closet' : 'Wardrobe'}.png`), clip })
    if (!closet) await p.screenshot({ path: out(`shots/final-${name}-full.png`) })
    log(`${side} idle`, await state(p))
    log('idle cost', await p.evaluate(() => ({ anims: document.getAnimations().filter(a => a.effect?.target?.closest?.('[data-tall]:not(.lit)')).length, filters: [...document.querySelectorAll('[data-tall], [data-tall] *')].filter(e => getComputedStyle(e).filter !== 'none').length, pointer: [...new Set([...document.querySelectorAll('[data-tall], [data-tall] *')].map(e => getComputedStyle(e).pointerEvents))], switcher: document.querySelectorAll('.sign-switcher,[popover=manual]').length })))
    log('errors', p.errors); await p.close()
  }
  const p = await open(b, { x: side === 'first' ? 29.5 : 60 })
  log(`reached ${id}`, await step(p, id)); await p.waitForTimeout(900)
  log('lit', await state(p))
  for (let i = 0; i < 2; i++) { await p.keyboard.press('q'); await p.waitForTimeout(1200); log(`Q${i + 1}`, (await state(p)).map(s => s.shown + ':' + s.glyphs)) }
  const choice = p.getByRole('button', { name: /closet|wardrobe/i })
  log('buttons', await choice.evaluateAll(es => es.map(e => e.innerText || e.ariaLabel)))
  await p.screenshot({ path: out(`shots/final-${name}-lit.png`) })
  log('errors', p.errors); await p.close()
}
const p = await open(b, { x: 14.2 })
await p.screenshot({ path: out('shots/final-marker.png') }); log('marker errors', p.errors)
await b.close()
