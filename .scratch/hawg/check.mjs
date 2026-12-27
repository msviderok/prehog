// Plays all six paths and the three skips side by side in the mockup, the way a visitor would.
import { launch } from '../../scripts/game.mjs'
const out = process.argv[2], url = 'file://' + new URL('mockup.html', import.meta.url).pathname
const b = await launch()
const run = async (v, key) => {
  const name = v + (key === 'Escape' ? 'esc' : key), errors = []
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } })
  p.on('pageerror', (e) => errors.push(e.message))
  const t0 = Date.now(), log = (...a) => console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + 's', ...a)
  const shot = (s) => p.screenshot({ path: `${out}/${name}-${s}.jpg`, type: 'jpeg', quality: 70 })
  try {
    await p.goto(url); await p.click(`[data-v=${v}]`); await p.click('#room', { position: { x: 20, y: 20 } })
    await p.waitForSelector('.opt'); await p.keyboard.press('Space'); await p.waitForTimeout(300); await shot('0ask')
    await p.keyboard.press(key)
    if (key === 'Escape') { await p.waitForTimeout(1600); await shot('1'); await p.keyboard.down('d'); await p.waitForTimeout(1500); await p.keyboard.up('d'); const x = await p.evaluate(() => me.x); log(x > 1000 ? 'ok walks' : 'FAIL stuck ' + x, errors) ; return }
    // Hold right (and run); press E when a hint shows, Tab when the phone rings, answer the receipt with Escape.
    await p.waitForTimeout(700); await shot('1')
    let still = Date.now(), was = 0
    let n = 2, done = false, entered = 0
    const did = new Set()
    while (Date.now() - t0 < 52000 && !done) {
      const s = await p.evaluate(() => ({ near: near?.label, id: near?.id, x: me.x, ahead: spots.some((s) => s.x > me.x - 60), inside: !!document.getElementById('inside'), ring: document.getElementById('corner').className, receipt: !!document.getElementById('receipt'), locked, target, hx: hawg.x, roam: spots.some((s) => s.id === 'hawg'), talk: !!talk?.choices }))
      if (Math.abs(s.x - was) > 5 || s.inside) { still = Date.now(); was = s.x }
      if (Date.now() - still > 14000) break
      if (s.receipt) { await p.waitForTimeout(1000); await shot(n++ + 'receipt'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); continue }
      if (s.roam) { done = true; break }
      if (s.inside) { await shot(n++ + 'in'); await p.keyboard.press('e'); await p.waitForTimeout(100); continue }
      if (s.ring.includes('ring')) { await p.keyboard.up('d'); await shot(n++ + 'ring'); await p.keyboard.press('Tab'); await p.waitForTimeout(700); await shot(n++ + 'phone'); await p.keyboard.press('Tab'); await p.waitForTimeout(1500); await shot(n++ + 'end'); continue }
      const wantE = s.near && !did.has(s.id) && ('DE'.includes(v) || s.id === s.target || (s.id.startsWith('door') && entered < 1))
      if (wantE) { did.add(s.id); if (s.id.startsWith('door')) entered++; await p.keyboard.up('d'); await p.keyboard.press('e'); await p.waitForTimeout(900); await shot(n++ + s.id); continue }
      if ('DE'.includes(v) && !s.ahead && s.x > s.hx - 250) { await p.keyboard.up('d') } else { await p.keyboard.down('Shift'); await p.keyboard.down('d') }
      if (v === 'C' && Math.random() < 0.3) await p.keyboard.press('Space')
      if (n < 14 && s.x > 1000 && Date.now() - (globalThis['s' + name] ?? 0) > 1300 && (globalThis['s' + name] = Date.now())) await shot(n++ + 'walk')
      await p.waitForTimeout(60)
    }
    await p.waitForTimeout(300); await shot(n + 'last')
    log(done ? 'ok finished' : 'FAIL not finished ' + JSON.stringify(await p.evaluate(() => ({ x: me.x, target, locked, h: hawg.x }))), errors)
  } catch (e) { log('FAIL', String(e).slice(0, 300), errors) } finally { await p.close() }
}
const only = process.argv[3]
await Promise.all(['D', 'E'].flatMap((v) => ['1', '2', 'Escape'].map((k) => [v, k])).filter(([v]) => !only || v === only).map((a) => run(...a)))
await b.close()
