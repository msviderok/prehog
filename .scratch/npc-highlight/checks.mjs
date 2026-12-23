import { launch, open, out } from './harness.mjs'
const b = await launch()
const enter = async (p, id) => { const on = () => p.evaluate((id) => document.querySelector(`.marker[data-layout-id="encounter-${id}"]`).dataset.collided === '1', id)
  for (const key of ['ArrowDown', 'ArrowUp']) for (let i = 0; i < 26 && !(await on()); i++) { await p.keyboard.down(key); await p.waitForTimeout(35); await p.keyboard.up(key); await p.waitForTimeout(50) } return on() }
const state = (p) => p.evaluate(() => { const seen = (s) => [...document.querySelectorAll(s)].filter((e) => getComputedStyle(e).visibility === 'visible' && +getComputedStyle(e).opacity > 0.05)
  return { dark: +getComputedStyle(document.querySelector('.limelight')).opacity, lines: seen('.outline-lines').length, lit: [...document.querySelectorAll('[data-lit]')].map((e) => e.dataset.layoutElement), painted: seen('.painted-speaker').length, name: seen('.who span').map((e) => e.textContent), dimmed: [...document.querySelectorAll('.asset[data-layout-plane="floor"]')].filter((e) => getComputedStyle(e).filter.includes('brightness')).length } })
const errs = (p) => p.errors.map((e) => e.slice(0, 90))
await Promise.all([
  (async () => { const p = await open(b, { x: 80.75 }); console.log('cafe before', await state(p)); await enter(p, 'personal'); await p.waitForTimeout(900); console.log('cafe talking', await state(p))
    await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(120); await p.screenshot({ path: out('shots/leaving.png') }); await p.waitForTimeout(500); await p.keyboard.up('ArrowLeft'); await p.waitForTimeout(700); console.log('cafe left', await state(p), errs(p)) })(),
  (async () => { const p = await open(b, { x: 49.17, reducedMotion: 'reduce' }); await enter(p, 'application'); await p.waitForTimeout(300); console.log('reduced', await state(p), await p.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('.limelight,.outline-lines,.who,.speech,.asset[data-layout-plane]')).length), errs(p)) })(),
  (async () => { const p = await open(b, { x: 29.6 }); await enter(p, 'wardrobe'); await p.waitForTimeout(900); console.log('wardrobe', await state(p)); await p.keyboard.press('e'); await p.waitForTimeout(2600); console.log('wardrobe open', await state(p)); await p.screenshot({ path: out('shots/dialog-wardrobe.png') }); console.log(errs(p)) })(),
  (async () => { const p = await open(b, { x: 72.09 }); await enter(p, 'drawboard'); await p.waitForTimeout(900); console.log('drawboard', await state(p)); await p.keyboard.press('e'); await p.waitForTimeout(2600); await p.screenshot({ path: out('shots/dialog-drawboard.png') }); console.log(errs(p)) })(),
])
await b.close()
