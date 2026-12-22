// node edges.mjs. Hybrid devices, turning and resizing, the keyboard of a tablet, conversations with hogs in a tall window.
import assert from 'node:assert/strict'
import { launch, open, out } from './harness.mjs'
const b = await launch(), wait = (p, ms = 400) => p.waitForTimeout(ms)
const stage = (p) => p.locator('[data-viewport]').first().boundingBox()
const only = process.argv[2]
const runs = {
  async hybrid() { // A slim tab on a laptop with a touch screen: the mouse comes first
    const p = await open(b, { width: 680, height: 860 }), c = await p.context().newCDPSession(p)
    assert.ok(await p.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches))
    const tap = async (x, y) => { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await wait(p, 60); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(p) }
    const s = await stage(p); assert.equal(await p.locator('.pad').count(), 0)
    const r = await p.locator('.deck-controls .ink-button').first().boundingBox(); await tap(r.x + 30, r.y + 20)
    assert.equal(await p.locator('.chrome-panel:popover-open').count(), 1, 'a tap on a button does its job'); assert.equal((await stage(p)).height, s.height)
    await p.keyboard.press('Escape'); await wait(p); await tap(300, 300); const t = await stage(p); assert.ok(t.height < s.height - 150, 'touching the street brings the thumbs'); assert.equal(await p.locator('.pad:visible').count(), 1); assert.ok(await p.locator('.tc > button').isVisible())
    await p.screenshot({ path: out('edge-hybrid-after-touch.png') }); return p
  },
  async resize() {
    const p = await open(b, { width: 1440, height: 900 })
    await p.locator('.window-sign', { hasText: 'Chats' }).click(); await wait(p); await p.locator('.person', { hasText: 'Marta' }).first().click(); await wait(p)
    await p.setViewportSize({ width: 680, height: 860 }); await wait(p); let s = await stage(p); assert.ok(Math.abs(s.height / 860 - 0.52) < 0.01, `chat open: ${s.height}`)
    await p.getByRole('button', { name: 'Close' }).click(); await wait(p); s = await stage(p); assert.ok(s.height > 730, 'closed'); 
    await p.locator('.deck-controls .ink-button').first().click(); await wait(p); await p.setViewportSize({ width: 600, height: 800 }); await wait(p); const l = await p.locator('.chrome-panel:popover-open').boundingBox(), r = await p.locator('.deck-controls .ink-button').first().boundingBox(); assert.ok(l.y + l.height <= r.y && l.y + l.height > r.y - 20, 'the list follows its button'); await p.keyboard.press('Escape')
    await p.setViewportSize({ width: 1440, height: 900 }); await wait(p); s = await stage(p); assert.equal(s.height, 900); assert.equal(await p.locator('.minimap').count(), 1); assert.equal(await p.evaluate(() => document.documentElement.hasAttribute('data-half')), false); return p
  },
  async keyboard() {
    const p = await open(b, { width: 768, height: 1024, touch: true }); await p.locator('.deck-controls .ink-button').first().tap(); await wait(p); await p.locator('.person', { hasText: 'Marta' }).first().tap(); await wait(p, 600); await p.locator('textarea').tap()
    await p.evaluate(() => { Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => 640 }); visualViewport.dispatchEvent(new Event('resize')) }); await wait(p)
    const s = await p.locator('.open-window').boundingBox(); assert.ok(s.y >= 0 && s.y + s.height <= 640 && s.height >= 200, JSON.stringify(s)); await p.screenshot({ path: out('edge-tablet-keyboard.png') }); return p
  },
  ...Object.fromEntries([[680, 860, false], [768, 1024, true], [560, 900, false]].map(([w, h, touch]) => [`talk${w}`, async () => {
    const p = await open(b, { width: w, height: h, touch, guest: true }); const t0 = Date.now(), seen = new Set(); let n = 0
    const hold = async (k, ms) => { await p.keyboard.down(k); await wait(p, ms); await p.keyboard.up(k) }
    const at = () => p.evaluate((w) => { const c = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.bottom] }; const me = [...document.querySelectorAll('[data-player-shadow],.player')].map(c)[0]; return { me, ms: [...document.querySelectorAll('.marker')].map(c).filter((m) => m[0] > 0 && m[0] < w), lit: document.querySelector('[data-encounter-ui] > .lit')?.textContent } }, w)
    while (Date.now() - t0 < 25000 && n < 3) { const s = await at(); if (s.lit && !seen.has(s.lit)) { seen.add(s.lit); await wait(p, 1200)
        const off = await p.evaluate(() => { const v = document.querySelector('[data-viewport]').getBoundingClientRect(); return [...document.querySelectorAll('[data-encounter-ui] > .lit :is(.dlg, .speech, .balloon, .hint)')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && (r.top < v.top - 1 || r.bottom > v.bottom + 1 || r.left < v.left - 1 || r.right > v.right + 1)).length }); assert.equal(off, 0, 'talk stays inside the street')
        await p.screenshot({ path: out(`edge-talk-${w}x${h}-${++n}.png`) }); await hold('s', 700); await hold('d', 700); continue }
      if (process.env.LOG) console.log(w, JSON.stringify([s.me, s.ms])); const m = s.ms.find((m) => m[0] > s.me[0] - 60); if (!m) { await hold('d', 400); continue }
      const dx = m[0] - s.me[0], dy = m[1] - s.me[1]; if (Math.abs(dx) > 14) await hold(dx > 0 ? 'd' : 'a', Math.min(300, Math.abs(dx) * 1.2)); else if (Math.abs(dy) > 4) await hold(dy > 0 ? 's' : 'w', 70); else { await wait(p, 300); if (!(await at()).lit) await hold('d', 500) } }
    if (!n) await p.screenshot({ path: '/private/tmp/claude-501/-Users-msv-codeforfun-prehog/98d98327-bf88-4534-9d1c-9c37b3c1e1fe/scratchpad/talk-' + w + '.png' }); assert.ok(n > 0, 'met nobody'); return p }])),
}
const r = await Promise.allSettled(Object.entries(runs).filter(([k]) => !only || k.startsWith(only)).map(async ([n, f]) => { const p = await f().catch((e) => { throw new Error(`${n}: ${e.message.slice(0, 300)}`) }); console.log('OK', n, p.errors.slice(0, 2)) }))
r.forEach((x) => x.reason && console.log('FAIL', x.reason.message)); await b.close()
