// Frame times while the light goes on and off, on a phone-sized screen with a 4x slower processor.
import { launch, open } from './harness.mjs'
const b = await launch()
for (const x of [38.63, 49.17]) {
  const p = await open(b, { width: 390, height: 844, touch: true, dpr: 2, x })
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await p.evaluate(() => { window.t = []; let last = performance.now(); const f = (n) => { window.t.push([n - last, !!document.querySelector('[data-limelight]')]); last = n; requestAnimationFrame(f) }; requestAnimationFrame(f) })
  for (let i = 0; i < 4; i++) { await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(800); await p.keyboard.up('ArrowLeft'); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(800); await p.keyboard.up('ArrowRight') }
  console.log(x, await p.evaluate(() => { const d = window.t.slice(5).map(([v]) => v).sort((a, b) => a - b); return { frames: d.length, median: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), worst: +d.at(-1).toFixed(1), litShare: +(window.t.filter(([, l]) => l).length / window.t.length).toFixed(2) } }))
  await p.context().close()
}
await b.close()
