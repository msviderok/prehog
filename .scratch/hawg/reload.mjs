import { launch, open } from '../../scripts/game.mjs'
const b = await launch(); const p = await open(b); const x = () => p.evaluate(() => ({ x: document.querySelector('.player[data-me]').style.getPropertyValue('--tx'), focus: document.activeElement?.className, has: document.hasFocus(), say: document.querySelector('[data-hawg-talk]')?.innerText }))
await p.waitForTimeout(1500); await p.keyboard.press('1'); await p.keyboard.down('d'); await p.waitForTimeout(3000); await p.keyboard.up('d'); console.log(await x())
await p.waitForTimeout(800); await p.reload(); await p.waitForTimeout(3500); console.log(await x())
for (const k of ['d', 's', 'd']) { await p.keyboard.down(k); await p.waitForTimeout(700); await p.keyboard.up(k); console.log(k, await x()) }
await b.close()
