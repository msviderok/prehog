import { cases, launch, open } from '../../scripts/game.mjs'
const b = await launch()
const watch = (p) => p.addInitScript(() => { const t = setInterval(() => { const s = document.querySelector('[data-hawg-talk] .balloon p'); if (s) { window.firstLine = { hidden: document.getElementById('boot')?.hidden ?? true, text: s.getAttribute('aria-label') }; clearInterval(t) } }, 10) })
await cases(b, { async boot(ok) {
  const p = await open(b); await watch(p)
  for (const what of ['first visit', 'mid-walk']) {
    await p.goto('http://localhost:3000/main'); await p.waitForFunction(() => window.firstLine, undefined, { timeout: 20000 })
    const l = await p.evaluate(() => window.firstLine); ok(`${what}: speaks after the loader (${l.text})`, l.hidden, l)
    if (what === 'first visit') { await p.waitForTimeout(500); await p.keyboard.press('1'); await p.keyboard.down('d'); await p.waitForTimeout(2600); await p.keyboard.up('d'); await p.waitForTimeout(1200) }
  } } })
