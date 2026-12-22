// node verify.mjs [name]. Plays with the console on the running dev server. Chats and calls run on a mock.
import assert from 'node:assert/strict'
import { launch, open } from '../handheld-and-tablet/harness.mjs'
import { out, SCREENS } from './shots.mjs'
const browser = await launch(), only = process.argv[2]
/** To the pixel: Chrome rounds the same height to another 64th of one. */
const same = (a, b, why) => assert.ok(['x', 'y', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) < 0.1), `${why} ${JSON.stringify([a, b])}`)
const wait = (p, ms = 300) => p.waitForTimeout(ms)
const rect = (p, s) => p.locator(s).first().boundingBox()
const mid = (r) => [r.x + r.width / 2, r.y + r.height / 2]
const X = (p) => p.evaluate(() => parseFloat(document.querySelector('.street-map .me').style.getPropertyValue('--x')))
const me = (p, a) => p.evaluate((a) => document.querySelector('[data-me]').getAttribute(a), a)
const street = (p) => p.evaluate(() => { const r = document.querySelector('[data-viewport]').getBoundingClientRect(); return [r.x, r.y, r.width, r.height, getComputedStyle(document.documentElement).getPropertyValue('--scale')].join() })
const stopped = async (p, why) => { await wait(p, 150); const x = await X(p); await wait(p, 250); assert.equal(await X(p), x, why); assert.equal(await p.locator('.dpad [data-held]').count(), 0, why) }
const arm = async (p, way) => mid(await rect(p, `.arm[data-way=${way}]`))
/** Buttons that can be hit, are big enough, on the console and not on each other. */
async function buttons(p) {
  const shell = await rect(p, '.console')
  const list = await p.locator('.deck-controls > .ink-button, .deck-controls > span > .ink-button, .console .action, .console .jump, .console .dpad').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { name: e.getAttribute('aria-label') ?? e.innerText.replace(/\s+/g, ' '), x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height, hit: e.contains(hit), fits: e.scrollWidth <= e.clientWidth + 1 } }))
  list.forEach((a, i) => {
    assert.ok(a.hit, `${a.name} covered`); assert.ok(a.w >= 44 && a.h >= 44, `${a.name} ${a.w}x${a.h}`)
    assert.ok(a.x > shell.x + 3 && a.r < shell.x + shell.width - 3 && a.y > shell.y && a.b < shell.y + shell.height - 3, `${a.name} sticks out ${JSON.stringify([a, shell])}`)
    for (const c of list.slice(i + 1)) assert.ok(a.r <= c.x || c.r <= a.x || a.b <= c.y || c.b <= a.y, `${a.name} / ${c.name} overlap`)
  })
  return list.map((a) => `${a.name} ${Math.round(a.w)}x${Math.round(a.h)}`).join(', ')
}
async function finger(p) {
  const c = await p.context().newCDPSession(p)
  return (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] })
}
const chatAndCall = async (p) => {
  const before = await street(p), still = async (when) => assert.equal(await street(p), before, `street moved: ${when}`)
  const seen = await p.evaluate(() => { window.__sizes = new Set(); const v = document.querySelector('[data-viewport]'); new ResizeObserver(() => window.__sizes.add(`${v.clientWidth}x${v.clientHeight}`)).observe(v) })
  const shell = await rect(p, '.console')
  await p.locator('.deck-controls .ink-button').first().click(); await wait(p, 400); same(await rect(p, '.chrome-panel'), shell, 'the list covers the console'); await still('list')
  await p.locator('.person', { hasText: 'Marta' }).first().click(); await wait(p, 600); same(await rect(p, '.open-window'), shell, 'the chat covers the console'); await still('chat')
  await p.getByRole('button', { name: /^Call / }).click(); await wait(p, 500)
  await p.evaluate(() => __mock.set((s) => ({ activeCall: { ...s.activeCall, status: 'in-progress', startedAt: Date.now(), myAudio: true, theirAudio: true } })))
  await p.getByRole('button', { name: 'Shrink below the street' }).click(); await wait(p, 500); await still('chat and call')
  await p.locator('.open-window[data-kind=chat]').getByRole('button', { name: 'Close' }).click(); await wait(p, 500); await still('call')
  const strip = await p.locator('.open-window[data-size=pip] .controls').boundingBox(), row = await rect(p, '.deck-controls'); assert.ok(strip.y + strip.height <= row.y + 1, 'the call is above the buttons')
  const during = await buttons(p)
  await p.locator('.open-window').getByRole('button', { name: 'End call' }).click(); await wait(p, 400); await still('all closed'); assert.ok(await p.locator('.console .dpad, .console .pad').isVisible()); same(await rect(p, '.console'), shell, 'the console is back')
  assert.equal((await p.evaluate(() => [...window.__sizes])).length, 1, 'never another size, not even for a moment')
  return during
}
const cross = (name) => async () => {
  const p = await open(browser, SCREENS[name]), h = SCREENS[name].height
  const share = (await rect(p, '[data-viewport]')).height / h; assert.ok(Math.abs(share - 0.52) < 0.005, `street ${share}`)
  const log = [`street ${(share * 100).toFixed(1)}%`, await buttons(p)]
  assert.equal(await p.locator('.tc > button').count(), 0)
  // Hold to walk, let go to stop
  const x0 = await X(p); await p.mouse.move(...(await arm(p, 'right'))); await p.mouse.down(); await wait(p, 700)
  const x1 = await X(p); assert.ok(x1 > x0 + 1, `right ${x0} ${x1}`); assert.equal(await me(p, 'data-is-walking'), '1'); await p.screenshot({ path: out(`${name}-6-walking.png`) })
  await p.mouse.up(); await stopped(p, 'let go')
  await p.mouse.move(...(await arm(p, 'left'))); await p.mouse.down(); await wait(p, 300); const x2 = await X(p); assert.ok(x2 < x1, 'left')
  // Slide over to the other arm without letting go, off the cross, and back
  await p.mouse.move(...(await arm(p, 'right'))); await wait(p, 250); assert.ok((await X(p)) > x2, 'slide'); const [ax, ay] = await arm(p, 'right')
  await p.mouse.move(ax + 160, ay); await stopped(p, 'slipped off'); await p.mouse.move(ax, ay); const x3 = await X(p); await wait(p, 200); assert.ok((await X(p)) > x3, 'back on it')
  // Nothing sticks when the window goes away
  await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await stopped(p, 'blur'); await p.mouse.up()
  await p.mouse.move(ax, ay); await p.mouse.down(); await wait(p, 100); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden }); await stopped(p, 'tab switch'); await p.mouse.up()
  // Run: Shift, or two taps
  await p.mouse.down(); await wait(p, 80); assert.equal(await me(p, 'data-is-running'), '0'); await p.keyboard.down('Shift'); await wait(p, 80); assert.equal(await me(p, 'data-is-running'), '1', 'shift'); await p.keyboard.up('Shift'); await wait(p, 80); assert.equal(await me(p, 'data-is-running'), '0'); await p.mouse.up(); await wait(p, 400)
  await p.mouse.down(); await p.mouse.up(); await p.mouse.down(); await wait(p, 80); assert.equal(await me(p, 'data-is-running'), '1', 'two taps'); await p.mouse.up(); await stopped(p, 'after running')
  // The keyboard still works, and no button has the focus
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'BODY'); const x4 = await X(p); await p.keyboard.down('ArrowLeft'); await wait(p, 200); await p.keyboard.up('ArrowLeft'); assert.ok((await X(p)) < x4, 'arrows')
  // A jumps, right away, and while walking
  const a = p.locator('.action', { hasText: 'Jump' }), b = p.locator('.action', { hasText: 'Interact' })
  await p.mouse.move(...mid(await a.boundingBox())); await p.mouse.down(); await wait(p, 60); assert.equal(await me(p, 'data-hop'), 'true', 'A jumps'); await wait(p, 250); await p.screenshot({ path: out(`${name}-7-jump.png`) }); await p.mouse.up(); await wait(p, 900); assert.equal(await me(p, 'data-hop'), null)
  // B with nothing around: goes in, nothing happens
  if (await b.getAttribute('data-ready') === null) { const u = p.url(); await b.click(); await wait(p); assert.equal(p.url(), u); assert.equal(await p.locator('dialog[open]').count(), 0) }
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'BODY'); await p.keyboard.press('Space'); await wait(p, 60); assert.equal(await me(p, 'data-hop'), 'true', 'Space still jumps'); await wait(p, 900)
  // Ping asks first
  await p.locator('.deck-controls').getByRole('button', { name: 'Ping me' }).click(); await wait(p); assert.ok(await p.locator('.ping-ask:popover-open').isVisible()); await p.screenshot({ path: out(`${name}-8-ping.png`) }); await p.getByRole('button', { name: 'Just testing' }).click(); await wait(p, 200)
  log.push('with a call: ' + (await chatAndCall(p)))
  if (SCREENS[name].touch) {
    const t = await finger(p), x5 = await X(p), at = await arm(p, 'right')
    await t('touchStart', ...at); await wait(p, 400); assert.ok((await X(p)) > x5, 'a thumb walks'); assert.equal(await p.locator('.tc-stick[data-active]').count(), 0, 'no stick over the cross'); await t('touchEnd'); await stopped(p, 'thumb up')
    await t('touchStart', ...at); await wait(p, 100); await t('touchCancel'); await stopped(p, 'touch cancelled')
    const s = await rect(p, '.console'); await t('touchStart', s.x + s.width / 2, s.y + s.height * 0.6); await wait(p, 100); assert.equal(await p.locator('.tc-stick[data-active]').count(), 0, 'no stick on the shell'); await t('touchEnd')
    await t('touchStart', 300, 200); await t('touchMove', 350, 200); await wait(p, 200); assert.equal(await p.locator('.tc-stick[data-active]').count(), 1, 'the stick on the street'); await t('touchEnd'); await stopped(p, 'stick up')
    await a.tap(); await wait(p, 60); assert.equal(await me(p, 'data-hop'), 'true', 'tap A')
  }
  return [log.join('\n   '), p]
}
const phone = (name) => async () => {
  const p = await open(browser, SCREENS[name]), h = SCREENS[name].height
  const share = (await rect(p, '[data-viewport]')).height / h; assert.ok(Math.abs(share - 0.52) < 0.005)
  const log = [`street ${(share * 100).toFixed(1)}%`, await buttons(p)], t = await finger(p), [px, py] = mid(await rect(p, '.pad'))
  assert.equal(await p.locator('.dpad, .action').count(), 0); assert.equal(await p.locator('.tc > button').count(), 0)
  const x0 = await X(p); await t('touchStart', px, py); await t('touchMove', px + 45, py); await wait(p, 500); assert.ok((await X(p)) > x0 + 0.5); await p.screenshot({ path: out(`${name}-6-walking.png`) }); await t('touchEnd'); await wait(p, 100); const x1 = await X(p); await wait(p, 200); assert.equal(await X(p), x1)
  await p.locator('.console .jump').tap(); await wait(p, 60); assert.equal(await me(p, 'data-hop'), 'true'); assert.equal(await p.locator('.tc-stick[data-active]').count(), 0); await wait(p, 900)
  for (const b of await p.locator('.deck-controls > .ink-button, .deck-controls > span > .ink-button').all()) { const [x, y] = mid(await b.boundingBox()); await t('touchStart', x, y); await t('touchMove', x + 30, y); assert.equal(await p.locator('.tc-stick[data-active]').count(), 0); await t('touchEnd'); await p.keyboard.press('Escape'); await wait(p, 250) }
  log.push('with a call: ' + (await chatAndCall(p)))
  return [log.join('\n   '), p]
}
/** B really opens what is next to you. As a guest, on the real page, and only with the console. */
const interact = (name) => async () => {
  const p = await open(browser, { ...SCREENS[name], guest: true }), b = p.locator('.action', { hasText: 'Interact' })
  const hold = async (way, ms) => { await p.mouse.move(...(await arm(p, way))); await p.mouse.down(); await wait(p, ms); await p.mouse.up() }
  const at = () => p.evaluate(() => { const c = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.bottom] }; const me = c(document.querySelector('[data-me]')); return { me, marker: [...document.querySelectorAll('.marker')].map(c).filter((m) => m[0] > me[0] - 60 && m[0] < innerWidth)[0] } })
  const ready = async () => (await b.getAttribute('data-ready')) !== null
  const words = () => p.evaluate(() => document.querySelector('[data-encounter-ui]')?.innerText.replace(/\s+/g, ' ').slice(0, 60) ?? '')
  const opened = () => p.evaluate(() => document.querySelector('#signin-modal[open]') ? 'sign in' : document.documentElement.dataset.activeNode || document.documentElement.classList.contains('marker-enter') || document.querySelectorAll('[data-dialog-slot] > *').length > 1 ? 'dialog' : '')
  async function walkToNext() {
    for (let i = 0; i < 70 && !(await ready()); i++) {
      const { me, marker } = await at(); if (!marker) { await hold('right', 300); continue }
      const dx = marker[0] - me[0], dy = marker[1] - me[1]
      if (Math.abs(dx) > 14) await hold(dx > 0 ? 'right' : 'left', Math.min(300, Math.abs(dx) * 1.2)); else await hold(dy > 0 ? 'down' : 'up', 70)
    }
    assert.ok(await ready(), 'B lights up next to somebody')
  }
  // Hawg only talks: B skips the typing
  await walkToNext(); await wait(p, 900); await p.screenshot({ path: out(`${name}-9-somebody.png`) })
  const off = await p.evaluate(() => { const v = document.querySelector('[data-viewport]').getBoundingClientRect(); return [...document.querySelectorAll('[data-encounter-ui] > .lit :is(.dlg, .speech, .balloon, .hint)')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && (r.top < v.top - 1 || r.bottom > v.bottom + 1 || r.left < v.left - 1 || r.right > v.right + 1)).length }); assert.equal(off, 0, 'talk stays inside the street')
  const typed = () => p.evaluate(() => [document.querySelectorAll('[data-encounter-ui] .ch.v').length, document.querySelectorAll('[data-encounter-ui] .ch').length]), log = [`Hawg typed ${await typed()}`]
  await b.click(); await wait(p, 60); const [some, all] = await typed(); assert.equal(some, all, 'B finishes the sentence'); log.push(`after B ${some},${all}`)
  // The next ones open something
  let what = ''
  for (let n = 0; n < 5 && what !== 'dialog'; n++) { await hold('down', 700); await hold('right', 700); await walkToNext(); await wait(p, 700); const w = await words(); await b.click(); await wait(p, 500); what = await opened(); if (!what) { await b.click(); await wait(p, 500); what = await opened() } log.push(`"${w}" → B → ${what || 'nothing'}`); if (what === 'sign in') { await p.keyboard.press('Escape'); await wait(p, 400) } }
  assert.equal(what, 'dialog', log.join()); await wait(p, 2500); await p.screenshot({ path: out(`${name}-10-after-B.png`) })
  assert.equal(await p.locator('.console').isVisible(), false, 'the dialog has the whole screen'); const x = await X(p); await p.keyboard.press('Escape'); await wait(p, 2500); assert.ok(await p.locator('.console').isVisible()); await hold('right', 300); assert.notEqual(await X(p), x, 'walks again'); await p.screenshot({ path: out(`${name}-11-closed.png`) })
  return [log.join('\n   '), p]
}
const looks = async () => {
  const p = await open(browser, { ...SCREENS['slim-680x860'], reducedMotion: 'reduce' })
  const pairs = await p.evaluate(() => {
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const lum = (v) => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0) }
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)]; return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2) }
    const css = (s, k = 'backgroundColor') => getComputedStyle(document.querySelector(s))[k], shell = css('.console')
    const probe = document.querySelector('.console').appendChild(document.createElement('i')), token = (t) => { probe.style.color = t; return getComputedStyle(probe).color }
    const all = { name: ratio(css('.badge', 'color'), css('.display')), labels: ratio(css('.action span', 'color'), shell), B: ratio(css('.action b', 'color'), css('.action b')), A: ratio(css('.action:last-child b', 'color'), css('.action:last-child b')), chats: ratio(css('.deck-controls .ink-button', 'color'), css('.deck-controls .ink-button')), ready: ratio('black', token('var(--rubber)')), 'arrow (3)': ratio(css('.dpad .arrow', 'fill'), css('.dpad .top', 'fill')), 'arrow held (3)': ratio(token('var(--ph-mustard-yellow)'), css('.dpad .top', 'fill')), 'focus A/B (3)': ratio(token('var(--ph-very-dark-cornflower-blue)'), shell), 'focus pills (3)': ratio(token('var(--ph-dark-cornflower-blue)'), shell) }
    probe.remove(); return all
  })
  for (const [k, r] of Object.entries(pairs)) assert.ok(r >= (k.includes('(3)') ? 3 : 4.5), `${k} ${r}`)
  for (const s of ['.console', '.dpad .cross', '.deck-controls .ink-button']) assert.equal(await p.locator(s).first().evaluate((e) => getComputedStyle(e).transitionProperty), 'none', s)
  assert.equal(await p.evaluate(() => document.querySelector('.console').getAnimations({ subtree: true }).length), 0, 'nothing on the console moves by itself')
  await p.keyboard.press('Tab'); for (let i = 0; i < 12 && !(await p.evaluate(() => document.activeElement.closest('.action'))); i++) await p.keyboard.press('Tab')
  assert.ok(await p.evaluate(() => document.activeElement.closest('.action')), 'Tab gets to B'); await p.screenshot({ path: out('slim-680x860-12-focus.png') })
  return [JSON.stringify(pairs), p]
}
const desktop = async () => {
  const p = await open(browser, { width: 1440, height: 900 })
  assert.equal(await p.locator('.console').count(), 0); assert.equal(await p.locator('main .shop-window .window-sign').count(), 3); assert.equal(await p.locator('.framing-switcher button').count(), 2); await p.screenshot({ path: out('desktop-1440x900-1-street.png') })
  await p.keyboard.press('m'); await wait(p, 200); const m = await rect(p, '.minimap .street-map'); assert.equal(m.height, 38)
  await p.locator('.window-sign', { hasText: 'Chats' }).click(); await wait(p); await p.locator('.person', { hasText: 'Marta' }).first().click(); await wait(p, 600)
  await p.getByRole('button', { name: /^Call / }).click(); await wait(p, 600); assert.equal(await p.locator('.open-window:visible').count(), 2); await p.screenshot({ path: out('desktop-1440x900-2-map-chat-call.png') })
  await p.getByRole('button', { name: 'Classic' }).click(); await wait(p); assert.equal(await p.evaluate(() => document.documentElement.dataset.framing), 'a'); await p.screenshot({ path: out('desktop-1440x900-3-classic.png') })
  return ['B, A, signs, M map, windows', p]
}
const runs = { ...Object.fromEntries(['slim-680x860', 'slim-560x900', 'tablet-768x1024-mouse', 'slim-320x568'].map((n) => [`interact-${n}`, interact(n)])), looks, desktop, ...Object.fromEntries(Object.keys(SCREENS).map((n) => [n, n.startsWith('phone') ? phone(n) : cross(n)])) }
await Promise.all(Object.entries(runs).filter(([n]) => !only || n.startsWith(only)).map(async ([n, f]) => { try { const [log, p] = await f(); console.log('OK  ', n, '\n   ' + log, p.errors.length ? p.errors.slice(0, 3) : '') } catch (e) { console.log('FAIL', n, e.stack.slice(0, 600)) } }))
await browser.close()
