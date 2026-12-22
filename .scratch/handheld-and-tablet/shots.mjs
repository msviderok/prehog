// node shots.mjs [name]. Walks through every view and state, checks the measures, takes the pictures.
import assert from 'node:assert/strict'
import { launch, open, out } from './harness.mjs'
const VIEWS = {
  'slim-680x860': [680, 860, false], 'slim-560x900': [560, 900, false],
  'tablet-768x1024-mouse': [768, 1024, false], 'tablet-768x1024-touch': [768, 1024, true], 'tablet-820x1180-touch': [820, 1180, true],
  'phone-390x844': [390, 844, true], 'phone-375x667': [375, 667, true], 'phone-320x568': [320, 568, true],
}
const only = process.argv[2]
const b = await launch()
const wait = (p, ms = 350) => p.waitForTimeout(ms)
const run = async (name, [w, h, touch]) => {
  const p = await open(b, { width: w, height: h, touch, dpr: 1 })
  const phone = touch && w < 600
  const shot = (n) => p.screenshot({ path: out(`${name}-${n}.png`) })
  const click = (l) => (touch ? l.tap() : l.click())
  const box = async (s) => { const r = await p.locator(s).first().boundingBox(); return { ...r, end: r.y + r.height } }
  const stage = () => box('[data-viewport]')
  const near = (a, z, m) => assert.ok(Math.abs(a - z) <= 1.5, `${name} ${m}: ${a} != ${z}`)
  const log = []
  assert.equal(await p.locator('.comms-style-switcher').count(), 0)
  // The lowest thing on the deck ends near the bottom edge
  const lowest = async () => p.evaluate(() => Math.max(...[...document.querySelectorAll('.deck-controls .ink-button, .pad, .tc > button, .open-window .ink-window')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.getBoundingClientRect().bottom)))
  const gap = async (n) => { const g = h - (await lowest()); log.push(`${n}: street ${((await stage()).height / h).toFixed(2)}, ${Math.round(g)}px below`); assert.ok(g >= 0 && g <= (phone ? 80 : touch ? 48 : 16), `${name} ${n} gap ${g}`) }
  await gap('street'); await shot('1-street')
  const s0 = await stage(); const row = await box('.deck-controls .ink-button'); const map = await box('.street-map')
  assert.ok(s0.end + 7 < map.y && map.end < row.y, 'one below the other'); assert.equal(await p.locator('.pad').count(), touch ? 1 : 0); assert.equal(await p.locator('.tc > button').count(), touch ? 1 : 0)
  // The list: native, light dismiss
  const chats = p.locator('.deck-controls .ink-button', { hasText: 'Chats' }), list = '.chrome-panel:popover-open', opened = () => p.locator(list).count()
  await click(chats); await wait(p); assert.equal(await opened(), 1); assert.equal(await p.locator('.chrome-panel').getAttribute('popover'), 'auto')
  const l = await box(list); assert.ok(l.x >= 0 && l.y >= 0 && l.end <= h && l.height > 200, `list ${JSON.stringify(l)}`); near((await stage()).height, s0.height, 'the list alone moves nothing'); await shot('2-list')
  touch ? await p.touchscreen.tap(w / 2, 20) : await p.mouse.click(w / 2, 20); await wait(p); assert.equal(await opened(), 0, 'outside')
  await click(chats); await wait(p); await p.keyboard.press('Escape'); await wait(p); assert.equal(await opened(), 0, 'Escape'); await click(chats); await wait(p); await click(phone ? p.locator('.chrome-panel .close') : chats); await wait(p); assert.equal(await opened(), 0, 'its own button')
  await click(chats); await wait(p); await click(p.locator('.person', { hasText: 'Marta' }).first()); await wait(p, 500); assert.equal(await opened(), 0, 'pick')
  const chat = '.open-window[data-kind=chat]:not([data-behind])'
  const half = async (n) => { const s = await stage(), c = await box(chat); assert.ok(c.y > s.end && h - c.end <= 8 && c.height >= (h < 600 ? 170 : 200) && s.height / h > 0.48 && s.height / h < 0.55, `${name} ${n} ${JSON.stringify([s, c])}`); await gap(n) }
  await half('chat'); await shot('3-chat')
  await click(p.getByRole('button', { name: 'All chats' })); await wait(p); const l2 = await box(list); assert.ok(l2.y > (await stage()).end && l2.end <= h, 'the list lies on the chat'); await p.keyboard.press('Escape'); await wait(p)
  await click(p.getByRole('button', { name: 'Full screen' })); await wait(p, 450); near((await box(chat)).height, h, 'full'); await click(p.getByRole('button', { name: 'Back to split screen' })); await wait(p, 450)
  await click(p.getByRole('button', { name: /^Call / })); await wait(p, 500)
  await p.evaluate(() => __mock.set((s) => ({ activeCall: { ...s.activeCall, status: 'in-progress', startedAt: Date.now() - 83000, myAudio: true, theirAudio: true } }))); await wait(p, 1100); near((await box('[data-kind=rtc]')).height, h, 'call'); await shot('4-call')
  await click(p.getByRole('button', { name: 'Shrink below the street' })); await wait(p); await half('chat and call'); await shot('5-chat-and-call')
  await click(p.locator(chat).getByRole('button', { name: 'Close' })); await wait(p); const [st, dc] = [await box('[data-kind=rtc]'), await box('.deck-controls')]; assert.ok(st.y > (await stage()).end && st.end <= dc.y, 'the strip has its room'); await gap('call'); await shot('6-call-strip')
  await click(p.getByRole('button', { name: 'End call' })); await wait(p); near((await stage()).height, s0.height, 'the street is back')
  assert.deepEqual(p.errors, []); console.log('OK', name, log.join(' | ')); await p.context().close()
}
const jobs = Object.entries(VIEWS).filter(([n]) => !only || n.startsWith(only))
const bad = []
await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift()); ) await run(...j).catch((e) => bad.push([j[0], e.stack.slice(0, 600)])) }))
bad.forEach((x) => console.log('FAIL', ...x)); await b.close()
