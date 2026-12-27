import { launch, open, stand } from '../../scripts/game.mjs'
const b = await launch(); const p = await open(b)
const st = () => p.evaluate(() => { const c = document.querySelector('[data-encounter-ui]:not([data-hawg-talk])'); return { ui: c?.innerHTML.replace(/<!--.*?-->/g,'').slice(0, 900), talk: document.querySelector('[data-hawg-talk]')?.innerText, m: document.querySelector('.marker[data-layout-id="encounter-intro"]')?.dataset.collided } })
await p.waitForTimeout(2200); await p.keyboard.press('1'); await p.keyboard.down('d'); await p.waitForTimeout(1200); await p.keyboard.up('d'); await p.waitForTimeout(800)
await p.keyboard.press('Escape'); await p.waitForTimeout(6000); await stand(p, 'intro'); await p.waitForTimeout(1500); console.log(await st())
for (let i = 0; i < 3; i++) { await p.keyboard.press('e'); await p.waitForTimeout(700); console.log('E', await st().then(({ talk, m }) => ({ talk, m }))) }
console.log(p.errors); await b.close()
