// node verify.mjs [name]. Nothing is written to a database: chats and calls run on `mock-convex.js`.
import assert from 'node:assert/strict'
import { launch, open, out } from './harness.mjs'
const only = process.argv[2]
const browser = await launch()
const wait = (p, ms = 400) => p.waitForTimeout(ms)
const rect = (p, s) => p.locator(s).first().boundingBox()
const person = (p, n) => p.locator('.person', { hasText: n }).first()
const live = (p, patch = {}) => p.evaluate((x) => __mock.set((s) => ({ activeCall: { ...s.activeCall, status: 'in-progress', startedAt: Date.now() - 83000, myAudio: true, theirAudio: true, ...x } })), patch)
const ring = (p, them = 'u3') => p.evaluate((t) => __mock.set((s) => ({ activeCall: { them: t, role: 'participant', status: 'awaiting-response' }, panels: __mock.openPanel(s, { type: 'rtc' }, { x: 0, y: 0 }) })), them)
const playerX = (p) => p.evaluate(() => document.querySelector('.street-map .me, .minimap .way i')?.style.getPropertyValue('--x'))
const stage = (p) => p.locator('[data-viewport]').first().boundingBox()
/** Taps have to land on the button itself, with 44px of room, and not on each other. */
async function buttons(p, scope, min = 43.9) {
  const found = await p.locator(`${scope} button:visible, ${scope} textarea:visible`).evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect(), b = getComputedStyle(e, '::before')
    const extra = (side) => (b.content !== 'none' && b.position === 'absolute' ? Math.max(0, -parseFloat(b[side]) || 0) : 0)
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return { name: e.getAttribute('aria-label') || e.textContent.trim() || e.name, x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width + extra('left') + extra('right'), h: r.height + extra('top') + extra('bottom'), hit: e === hit || e.contains(hit), fits: e.scrollWidth <= e.clientWidth + 1 }
  }))
  const { width, height } = p.viewportSize()
  for (const [i, a] of found.entries()) {
    assert.ok(a.hit, `${a.name} is covered`)
    assert.ok(a.x >= 0 && a.r <= width && a.y >= 0 && a.b <= height, `${a.name} off screen ${JSON.stringify(a)}`)
    if (!/Choose/.test(a.name)) assert.ok(a.w >= min && a.h >= min, `${a.name} ${a.w}x${a.h}`)
    for (const c of found.slice(i + 1)) assert.ok(a.r <= c.x + 3.5 || c.r <= a.x + 3.5 || a.b <= c.y + 0.5 || c.b <= a.y + 0.5, `${a.name} / ${c.name} overlap`)
  }
  return found.map((f) => f.name)
}
async function drag(p, x, y, dx) {
  const c = await p.context().newCDPSession(p)
  const at = (type, X) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X, y }] })
  await at('touchStart', x); for (let i = 1; i <= 6; i++) await at('touchMove', x + (dx * i) / 6)
  await wait(p, 700); const active = await p.locator('.tc-stick[data-active]').count(); await at('touchEnd'); await wait(p, 150); return active
}
const contrast = (p, list) => p.evaluate((list) => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgb = (v) => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data] }
  const lum = (v) => v.slice(0, 3).map((x) => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0)
  return list.flatMap((s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).slice(0, 6).map((e) => {
    let bg = e; while (bg && rgb(getComputedStyle(bg).backgroundColor)[3] < 255) bg = bg.parentElement
    const st = getComputedStyle(e, s.includes('textarea') ? '::placeholder' : null), a = lum(rgb(st.color)), b = lum(rgb(getComputedStyle(bg).backgroundColor))
    return [s, +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2)]
  }))
}, list)

const phone = (w, h) => async () => {
  const shot = (n) => p.screenshot({ path: out(`mobile-${w}x${h}-${n}.png`) })
  const p = await open(browser, { width: w, height: h, touch: true, dpr: 2 })
  // Locked to C, half and half
  assert.equal(await p.evaluate(() => document.documentElement.dataset.framing), 'c')
  assert.equal(await p.locator('.framing-switcher').count(), 0); assert.equal(await p.locator('.shop-window').count(), 0); assert.equal(await p.locator('.minimap').count(), 0)
  const s = await stage(p); assert.ok(s.height / h > 0.48 && s.height / h < 0.55, `street ${s.height / h}`)
  console.log(w, 'street', (s.height / h).toFixed(2), await buttons(p, '.deck-controls'), await buttons(p, '.tc'))
  const row = await rect(p, '.deck-controls .ink-button'), map = await rect(p, '.street-map'), jump = await rect(p, '.tc > button'), pad = await rect(p, '.pad')
  assert.ok(s.y + s.height + 7 < map.y && map.y + map.height < row.y && row.y + row.height < Math.min(jump.y, pad.y) && pad.x + pad.width < jump.x && Math.max(jump.y + jump.height, pad.y + pad.height) <= h, 'one below the other')
  await shot('1-deck')
  // A thumb on a button, or in the gap next to it, never walks
  for (const b of await p.locator('.deck-controls .ink-button:visible').all()) { const r = await b.boundingBox(); assert.equal(await drag(p, r.x + r.width / 2, r.y + r.height / 2, 40), 0, 'the stick stays away'); await p.keyboard.press('Escape'); await wait(p, 200) }
  assert.equal(await drag(p, row.x + row.width + 4, row.y + 20, 30), 0, 'nor from the gap')
  assert.equal(await drag(p, pad.x + pad.width / 2, pad.y + pad.height / 2, 40), 1, 'the pad does walk')
  // Ping asks first
  await p.locator('.deck-controls').getByRole('button', { name: 'Ping me' }).tap(); await wait(p)
  const ask = await rect(p, '.ping-ask:popover-open'); assert.ok(ask.x >= 0 && ask.x + ask.width <= w && ask.y >= 0 && ask.y + ask.height <= h); await shot('2-ping')
  await p.getByRole('button', { name: 'Just testing' }).tap(); await wait(p)
  // Chat: bottom half
  await p.locator('.deck-controls .ink-button').first().tap(); await wait(p); await shot('3-chats-list')
  const list = await rect(p, '.chrome-panel:popover-open'); assert.ok(list.y > s.y + s.height && list.y + list.height <= h)
  await person(p, 'Marta').tap(); await wait(p, 600)
  let sheet = await rect(p, '.open-window'); assert.ok(sheet.y > s.y + s.height && sheet.y + sheet.height <= h, 'below the street')
  await buttons(p, '.open-window'); await shot('4-chat-split')
  // The game goes on above it
  const x0 = await playerX(p); assert.equal(await drag(p, 140, s.y + 60, -60), 1, 'the street walks'); assert.notEqual(await playerX(p), x0)
  // Writing doesn't walk, and stays at the end
  const field = p.locator('textarea'); await field.tap(); const x1 = await playerX(p)
  assert.ok(parseFloat(await field.evaluate((e) => getComputedStyle(e).fontSize)) >= 16)
  await p.keyboard.type('add a wasd mm ', { delay: 20 }); await p.keyboard.press('Enter'); await wait(p)
  assert.equal(await playerX(p), x1); assert.equal(await p.locator('.message p').last().textContent(), 'add a wasd mm')
  const atEnd = () => p.locator('.messages').evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight < 2)
  assert.ok(await atEnd()); assert.ok(await field.evaluate((e) => e === document.activeElement))
  // The keyboard comes up
  const kb = (on, top = 0) => p.evaluate(([on, top]) => { const v = visualViewport; Object.defineProperty(v, 'height', { configurable: true, get: () => (on ? Math.round(innerHeight * 0.6) : innerHeight) }); Object.defineProperty(v, 'offsetTop', { configurable: true, get: () => top }); v.dispatchEvent(new Event('resize')) }, [on, top])
  await kb(true); await wait(p); sheet = await rect(p, '.open-window'); assert.ok(sheet.y >= 0 && sheet.y + sheet.height <= Math.round(h * 0.6) && sheet.height >= 200, `above the keyboard ${JSON.stringify(sheet)}`); assert.ok(await atEnd()); await shot('5-chat-keyboard')
  await kb(true, 90); await wait(p, 200); sheet = await rect(p, '.open-window'); assert.ok(sheet.y >= 90 && sheet.y + sheet.height <= 90 + Math.round(h * 0.6), 'and when iOS scrolls'); await kb(false); await wait(p, 200)
  // Full screen and back
  await p.getByRole('button', { name: 'Full screen' }).tap(); await wait(p, 500)
  sheet = await rect(p, '.open-window'); assert.deepEqual([sheet.x, sheet.y, sheet.width, sheet.height], [0, 0, w, h]); await buttons(p, '.open-window'); await shot('6-chat-full')
  await kb(true); await wait(p, 200); sheet = await rect(p, '.open-window'); assert.equal(sheet.height, Math.round(h * 0.6)); await kb(false); await wait(p, 200)
  await p.getByRole('button', { name: 'All chats' }).tap(); await wait(p); await person(p, 'Unknown').tap(); await wait(p, 600)
  assert.ok(await p.getByRole('region', { name: 'Chat with Unknown User' }).isVisible(), 'the other chat')
  assert.equal(await p.locator('.open-window:visible').count(), 1)
  await p.getByRole('button', { name: 'Back to split screen' }).tap(); await wait(p, 500); assert.ok((await p.locator('.open-window:not([data-behind])').boundingBox()).y > s.y + s.height)
  // Call: full screen first
  await p.getByRole('button', { name: /^Call / }).tap(); await wait(p, 600)
  const call = '.open-window[data-kind=rtc]'; sheet = await rect(p, call); assert.deepEqual([sheet.y, sheet.width, sheet.height], [0, w, h]); console.log(w, 'call', await buttons(p, call))
  await live(p); await wait(p, 1200); console.log(w, 'call', await buttons(p, call)); await shot('7-call-full')
  const [face, cap, me] = await Promise.all(['.view[data-whos=them-view] .face', '.view[data-whos=them-view] .caption', '.view[data-whos=my-view]'].map((q) => rect(p, `${call} ${q}`)))
  assert.ok(me.y >= cap.y + cap.height || me.x >= cap.x + cap.width, 'your picture is clear of the words'); assert.ok(face.y + face.height <= cap.y)
  await p.getByRole('button', { name: 'Choose microphone' }).tap(); await wait(p); assert.ok(await p.locator('.device-menu').evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }), 'the menu is on top'); await shot('8-call-devices'); await p.keyboard.press('Escape'); await wait(p)
  await p.evaluate(() => (window.__video = document.querySelector('[data-whos=them-view] video')))
  await p.getByRole('button', { name: 'Shrink below the street' }).tap(); await wait(p)
  sheet = await rect(p, call); assert.ok(sheet.y > s.y + s.height); assert.deepEqual(await buttons(p, call), ['Microphone', 'Camera', 'Full screen', 'End call']); await buttons(p, '.open-window[data-kind=chat]:not([data-behind])'); await shot('9-chat-and-call')
  await p.getByRole('button', { name: 'Full screen' }).last().tap().catch(() => {}); await wait(p, 300)
  if (await p.evaluate(() => document.documentElement.dataset.call) === 'full') { await p.getByRole('button', { name: 'Shrink below the street' }).tap(); await wait(p) }
  if (await p.evaluate(() => document.documentElement.dataset.chat) === 'full') { await p.getByRole('button', { name: 'Back to split screen' }).tap(); await wait(p) }
  // Close both chats: the call is the same one
  while (await p.locator('.open-window[data-kind=chat]').count()) { await p.locator('.open-window:not([data-behind])').getByRole('button', { name: 'Close' }).tap(); await wait(p) }
  assert.ok(await p.evaluate(() => window.__video === document.querySelector('[data-whos=them-view] video')), 'closing a chat keeps the call alive'); assert.equal(await p.evaluate(() => document.documentElement.dataset.call), 'pip')
  const names = [...await buttons(p, call), ...await buttons(p, '.deck-controls'), ...await buttons(p, '.tc')]; console.log(w, 'strip', names)
  const strip = await rect(p, call), row2 = await rect(p, '.deck-controls'), j2 = await rect(p, '.tc > button'); assert.ok(strip.y + strip.height <= row2.y + 2 && row2.y + row2.height <= j2.y + 8); await shot('10-call-strip')
  const x2 = await playerX(p) ?? 'hidden'; const pd = await rect(p, '.pad'); assert.equal(await drag(p, pd.x + pd.width / 2, pd.y + pd.height / 2, 40), 1); if (x2 !== 'hidden') assert.notEqual(await playerX(p), x2)
  await live(p, { myVideo: true, theirVideo: true }); await wait(p); await shot('11-call-strip-video')
  await p.locator(call).getByRole('button', { name: 'Full screen' }).tap(); await wait(p, 500); assert.equal((await rect(p, call)).height, h)
  await p.getByRole('button', { name: 'End call' }).tap(); await wait(p); assert.equal(await p.locator(call).count(), 0)
  // Somebody with a long name rings
  await ring(p); await wait(p, 700); assert.equal((await rect(p, call)).height, h, 'the next call is on the whole screen again'); await buttons(p, call); await shot('12-incoming')
  await p.getByRole('button', { name: 'Shrink below the street' }).tap(); await wait(p); assert.deepEqual(await buttons(p, call), ['Accept', 'Full screen', 'Decline']); await shot('13-incoming-strip')
  await p.getByRole('button', { name: 'Accept' }).tap(); await wait(p); assert.ok(await p.getByRole('button', { name: 'End call' }).isVisible())
  return p
}
const runs = {
  p390: phone(390, 844), p320: phone(320, 568), p375: phone(375, 667),
  async guest() {
    for (const [w, h] of [[390, 844], [320, 568]]) {
      const p = await open(browser, { width: w, height: h, touch: true, dpr: 2, guest: true })
      assert.deepEqual((await buttons(p, '.deck-controls')).map((n) => n.slice(0, 7)), ['Chats a', 'Sign in', 'Ping me']); await p.screenshot({ path: out(`mobile-${w}x${h}-0-guest.png`) })
      await p.locator('.deck-controls').getByRole('button', { name: 'Sign in', exact: true }).tap(); await wait(p, 600); assert.ok(await p.locator('#signin-modal[open]').isVisible()); console.log(w, 'guest', p.errors.slice(0, 3)); await p.context().close()
    }
    return { errors: [] }
  },
  async desktop() {
    const p = await open(browser, { width: 1440, height: 900 }); const isOpen = () => p.locator('.minimap .street-map').count()
    assert.equal(await isOpen(), 0); assert.equal(await p.locator('main .shop-window .window-sign').count(), 3); assert.equal(await p.locator('.deck-controls').count(), 0); await p.screenshot({ path: out('desktop-1-map-collapsed.png') })
    await p.keyboard.press('m'); assert.equal(await isOpen(), 1); await wait(p, 100); await p.screenshot({ path: out('desktop-2-map-expanded.png') })
    const [m, v] = [await rect(p, '.minimap'), await rect(p, '.framing-switcher')]; assert.ok(v.x + v.width < m.x && m.y > 800)
    const x = await playerX(p); await p.keyboard.down('d'); await wait(p, 900); await p.keyboard.up('d'); assert.notEqual(await playerX(p), x, 'the dot walks')
    await p.keyboard.press('m'); assert.equal(await isOpen(), 0)
    for (const k of ['Control+m', 'Meta+m', 'Alt+m']) { await p.keyboard.press(k); assert.equal(await isOpen(), 0, k) }
    await p.locator('.minimap .chip').click(); assert.equal(await isOpen(), 1); await p.locator('.minimap .chip').click(); assert.equal(await isOpen(), 0)
    // Not behind the question of "Ping me", and not behind the list
    await p.getByRole('button', { name: 'Ping me' }).click(); await wait(p); await p.keyboard.press('m'); assert.equal(await isOpen(), 0, 'ping'); await p.keyboard.press('Escape'); await wait(p)
    const pick = async (n) => { await p.locator('.window-sign', { hasText: 'Chats' }).click(); await wait(p, 250); await p.keyboard.press('m'); assert.equal(await isOpen(), 0, 'list'); await person(p, n).click(); await wait(p) }
    await pick('Unknown'); await pick('Marta'); assert.equal(await p.locator('.open-window').count(), 2)
    await p.locator('.open-window').nth(1).locator('textarea').click(); await p.keyboard.type('mmm hm'); assert.equal(await isOpen(), 0, 'writing'); assert.equal(await p.locator('.open-window').nth(1).locator('textarea').inputValue(), 'mmm hm')
    await p.keyboard.press('Escape'); await p.keyboard.press('m'); assert.equal(await isOpen(), 1, 'after writing')
    // Windows still float: drag, click to front, stay on screen
    const w0 = await p.locator('.open-window').nth(0).boundingBox(); await p.mouse.move(w0.x + 150, w0.y + 25); await p.mouse.down(); await p.mouse.move(w0.x + 170, w0.y + 40, { steps: 3 }); await p.mouse.move(1439, 899, { steps: 10 }); await p.mouse.up(); await wait(p)
    const w1 = await p.locator('.open-window').nth(0).boundingBox(); assert.ok(w1.x > w0.x && w1.x + w1.width <= 1428.5 && w1.y + w1.height <= 888.5)
    assert.equal(await p.getByRole('button', { name: 'Full screen' }).count(), 0); await p.screenshot({ path: out('desktop-3-chats-and-map.png') })
    // B and A
    await p.getByRole('button', { name: 'Classic' }).click(); await wait(p); assert.equal(await p.evaluate(() => document.documentElement.dataset.framing), 'a'); await p.getByRole('button', { name: 'Full street' }).click(); await wait(p); assert.equal(await p.evaluate(() => document.documentElement.dataset.framing), 'b')
    // Narrow and back: sheets and windows swap, nothing is lost
    await p.setViewportSize({ width: 500, height: 900 }); await wait(p, 600); assert.equal(await p.locator('.minimap').count(), 0); assert.equal(await p.locator('.open-window:visible').count(), 1); await p.screenshot({ path: out('desktop-4-narrow-tab.png') })
    await p.setViewportSize({ width: 1440, height: 900 }); await wait(p, 600); assert.equal(await p.locator('.open-window:visible').count(), 2); assert.equal(await p.evaluate(() => document.documentElement.dataset.chat), undefined)
    return p
  },
  async contrast() {
    for (const comms of ['paper', 'handheld', 'bulletin']) {
      const p = await open(browser, { width: 1440, height: 900, comms, reducedMotion: 'reduce' }), all = []
      const look = async (l) => all.push(...await contrast(p, l))
      await p.evaluate(() => __mock.set((s) => ({ messages: [...s.messages, { _id: 'new', chatId: 'c1', userId: 'u1', type: 'dm', body: 'Are you there?', _creationTime: Date.now() }] })))
      await p.locator('.window-sign', { hasText: 'Chats' }).click(); await wait(p); await look(['.person .name', '.person .preview', '.person .preview b', '.person time', '.person .new', '[data-slot=tabs-trigger]'])
      await person(p, 'Marta').click(); await wait(p); await look(['.window-bar h2', '.presence', '.window-button', '.message p', '.message a', '.message time', 'textarea', '.composer .ink-button'])
      await p.locator('textarea').fill('Hi'); await wait(p, 200); await look(['.composer .ink-button']); await p.evaluate(() => (__mock.failSends = true)); await p.getByRole('button', { name: 'Send' }).click(); await wait(p); await look(['.composer [role=alert]'])
      await p.getByRole('button', { name: /^Call / }).click(); await wait(p); await look(['.window-bar .state', '.stage .caption', '.controls .ink-button']); await live(p, { myAudio: false }); await wait(p, 1100); await look(['.window-bar .state', '.controls .ink-button', '.window-button', '.stage .caption', '.stage .muted'])
      for (const [s, r] of all) assert.ok(r >= 4.5, `${comms} ${s}: ${r}`)
      assert.equal(await p.locator('.ink-window').first().evaluate((e) => getComputedStyle(e).transitionProperty), 'none'); assert.equal(await p.locator('.controls .ink-button').first().evaluate((e) => getComputedStyle(e).transitionProperty), 'none')
      console.log(comms, all.length, 'pairs, lowest', Math.min(...all.map((x) => x[1]))); await p.context().close()
    }
    return { errors: [] }
  },
}
const r = await Promise.allSettled(Object.entries(runs).filter(([k]) => !only || k === only).map(async ([n, f]) => { const p = await f(); console.log('OK', n, p.errors.slice(0, 4)) }))
r.forEach((x) => x.reason && console.log('FAIL', x.reason.stack.slice(0, 700)))
await browser.close()
