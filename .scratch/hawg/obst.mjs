import { launch, open } from '../../scripts/game.mjs'
const b = await launch(); const p = await open(b)
// which y lets you walk through, at a few heights
await p.waitForTimeout(500); await p.keyboard.press('Escape')
for (const y of [80, 84, 88, 90, 93, 96, 99]) { 
  await p.evaluate((y)=>dispatchEvent(new CustomEvent('prehog:teleport',{detail:{x:14,y},cancelable:true})), y)
  await p.keyboard.down('Shift'); await p.keyboard.down('d'); let x=0; for(let i=0;i<60;i++){ await p.waitForTimeout(120); const n=await p.evaluate(()=>parseFloat(document.querySelector('.player[data-me]').style.getPropertyValue('--tx'))); if(Math.abs(n-x)<2) break; x=n }
  await p.keyboard.up('d'); console.log(y, x) }
await b.close()
