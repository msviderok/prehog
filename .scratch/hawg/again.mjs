import { launch, open, stand } from '../../scripts/game.mjs'
const b = await launch()
const go = async (name, walk) => { const p = await open(b)
const st = () => p.evaluate(() => { const c = document.querySelector('[data-encounter-ui]:not([data-hawg-talk]) button'); return { btn: c?.innerText, dis: c?.disabled, focus: document.activeElement?.outerHTML.slice(0, 80), talk: document.querySelector('[data-hawg-talk]')?.innerText.slice(0, 40), away: getComputedStyle(document.querySelector('[data-scene-elements] > .asset[data-layout-id="experience"]')).getPropertyValue('--dtx') } })
await p.waitForTimeout(1800); await p.keyboard.press('Escape'); await p.waitForTimeout(3500); await stand(p, 'intro'); await p.waitForTimeout(1000)
await p.keyboard.press('e'); await p.waitForTimeout(600); console.log(name, 1, await st())
if (walk) { await p.keyboard.press('2'); await p.keyboard.down('d'); await p.waitForTimeout(700); await p.keyboard.up('d'); await p.waitForTimeout(1000); console.log(name, 'w', await st()) }
await p.keyboard.press('Escape'); await p.waitForTimeout(5500); await stand(p, 'intro'); await p.waitForTimeout(1500); console.log(name, 2, await st())
await p.keyboard.press('e'); await p.waitForTimeout(600); console.log(name, 3, await st()); await p.keyboard.press('e'); await p.waitForTimeout(600); console.log(name, 4, await st()) }
await Promise.all([go('stay'), go('walk', true)]); await b.close()
