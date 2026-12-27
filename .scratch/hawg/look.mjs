import { launch, open } from '../../scripts/game.mjs'
const b = await launch(); const p = await open(b)
await p.waitForTimeout(3500)
console.log(await p.evaluate(()=>({me:document.querySelector('.player[data-me]').outerHTML.slice(0,500), hawg:document.querySelector('[data-scene-elements] > .asset[data-layout-id="experience"]')?.outerHTML.slice(0,600), talk:document.querySelector('[data-hawg-talk]')?.innerText})), p.errors)
await p.screenshot({path:process.argv[2]}); await b.close()
