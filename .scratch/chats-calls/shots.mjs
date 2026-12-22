import assert from 'node:assert/strict'
import { launch, open, out } from './harness.mjs'

// Five separate browsers' worth of checks. They share one Chrome and run side by side.
const only = process.argv[2]
const browser = await launch()
const wait = (page, ms = 350) => page.waitForTimeout(ms)
const person = (page, name) => page.locator('.person', { hasText: name })
const sign = (page) => page.locator('.window-sign', { hasText: 'Chats' })
const pick = async (page, name) => {
  await sign(page).click()
  await person(page, name).first().click()
  await wait(page, 500)
}
const box = (page, name) => page.getByRole('region', { name }).boundingBox()

const windowBox = (page, i = 0) => page.locator('.open-window').nth(i).boundingBox()
const inside = (b, w, h) => assert.ok(b.x >= 11.5 && b.y >= 11.5 && b.x + b.width <= w - 11.5 && b.y + b.height <= h - 11.5, `inside the screen: ${JSON.stringify(b)}`)
const drag = async (page, i, to) => {
  const b = await windowBox(page, i)
  await page.mouse.move(b.x + 150, b.y + 30)
  await page.mouse.down()
  await page.mouse.move(b.x + 160, b.y + 40, { steps: 3 })
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await page.mouse.up()
  await wait(page, 60)
  const right = await windowBox(page, i)
  await wait(page, 400)
  assert.deepEqual(await windowBox(page, i), right, 'does not jump after the drop')
  return right
}
const playerX = (page) => page.evaluate(() => document.querySelector('.player, [data-player]')?.getBoundingClientRect().x)
/** WCAG contrast of the text of each element on the first opaque background behind it. */
const contrast = (page, selectors) => page.evaluate((list) => {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgb = (color) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data] }
  const lum = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
  return list.map((selector) => {
    const el = document.querySelector(selector)
    if (!el) return [selector, null]
    let bg = el
    while (bg && rgb(getComputedStyle(bg).backgroundColor)[3] < 255) bg = bg.parentElement
    const [a, b] = [lum(rgb(getComputedStyle(el).color)), lum(rgb(getComputedStyle(bg).backgroundColor))]
    return [selector, +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2)]
  })
}, selectors)
const aa = async (page, selectors) => {
  const found = await contrast(page, selectors)
  for (const [selector, ratio] of found) assert.ok(ratio >= 4.5, `${selector}: ${ratio}`)
  console.log('  contrast', found.map(([s, r]) => `${s} ${r}`).join(' | '))
}
const setCall = (page, patch) => page.evaluate((p) => window.__mock.set((s) => ({ activeCall: { ...s.activeCall, ...p } })), patch)
const noOverlap = async (page, selector) => {
  const boxes = await page.locator(selector).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom, e.textContent] }))
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) assert.ok(a[1] <= b[0] + 3.5 || b[1] <= a[0] + 3.5 || a[3] <= b[2] || b[3] <= a[2], `overlap ${a} / ${b}`)
}

const facesApart = async (page) => {
  const [them, me] = [await page.locator('[data-whos=them-view] .face').boundingBox(), await page.locator('.view[data-whos=my-view]').boundingBox()]
  assert.ok(them.x + them.width + 5 <= me.x || them.y + them.height + 5 <= me.y, 'the two pictures do not touch')
  const caption = await page.locator('[data-whos=them-view] .caption').boundingBox()
  assert.ok(caption.x + caption.width <= me.x, 'the caption is clear of your picture')
}

const runs = {
  async popover() {
    const page = await open(browser, { width: 1200, height: 820, dpr: 2 })
    const clip = { x: 0, y: 290, width: 460, height: 420 }
    // One chat, like in the report.
    await page.evaluate(() => window.__mock.set((s) => ({ chats: s.chats.slice(0, 1), online: [] })))
    await sign(page).click()
    await wait(page)
    await page.screenshot({ path: out('01-chats-one-row.png'), clip })
    await page.keyboard.press('Escape')
    await page.evaluate(() => window.__mock.reset())
    await sign(page).click()
    await person(page, 'Marta').hover()
    await wait(page)
    await page.screenshot({ path: out('02-chats-hover.png'), clip })
    await aa(page, ['.person:hover .name', '.person:hover .preview', '.person:hover time', '.person .preview b', '.person .preview', '.person time'])
    await page.getByRole('tab', { name: 'New people' }).click()
    await wait(page)
    await page.screenshot({ path: out('03-new-people.png'), clip })
    await person(page, 'Sam').click()
    await wait(page, 500)
    assert.equal(await page.locator('.chrome-panel:popover-open').count(), 0, 'closes after a pick')
    assert.equal(await page.locator('.open-window').count(), 1)
    assert.ok(await page.getByText('No messages yet. Say hi!').isVisible())
    // A message comes in while its window is closed.
    assert.equal(await page.locator('.news').getAttribute('data-kind'), 'online')
    await page.evaluate(() => window.__mock.set((s) => ({ messages: [...s.messages, { _id: 'new', chatId: 'c1', userId: 'u1', type: 'dm', body: 'Are you there?', _creationTime: Date.now() }] })))
    await wait(page)
    assert.equal(await page.locator('.news').getAttribute('data-kind'), 'message')
    await sign(page).click()
    await page.getByRole('tab', { name: 'Chats' }).click()
    await page.mouse.move(700, 60)
    await wait(page)
    await page.screenshot({ path: out('05-new-message.png'), clip })
    await person(page, 'Unknown').click()
    await wait(page, 500)
    assert.equal(await page.locator('.news').getAttribute('data-kind'), 'online', 'read once it is open')
    return page
  },
  async desktop() {
    const page = await open(browser, { width: 1280, height: 820, dpr: 2 })
    await pick(page, 'Unknown User')
    await pick(page, 'Marta')
    assert.equal(await page.locator('.open-window').count(), 2, 'the first chat stays open')
    await page.screenshot({ path: out('04-two-chats.png') })
    let [a, b] = [await windowBox(page, 0), await windowBox(page, 1)]
    assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x, 'side by side')

    // Links
    const link = page.getByRole('link', { name: /github/ })
    assert.deepEqual(await link.evaluate((e) => [e.href, e.target, e.rel]), ['https://github.com/PostHog/posthog/pulls?q=is%3Aopen', '_blank', 'noopener noreferrer'])
    assert.equal(await page.locator('.messages img').count(), 0)
    assert.equal(await page.locator('.messages a').count(), 2)
    await aa(page, ['.message[data-whos=mine] a', '.message[data-whos=their] a', '.message[data-whos=mine] time', '.message[data-whos=their] time', '.presence', '.presence[data-online]', '.message[data-type=system] time'])

    // Dragging: off every edge, then over the other window
    inside(await drag(page, 0, { x: -400, y: -300 }), 1280, 820)
    inside(await drag(page, 0, { x: 1279, y: 819 }), 1280, 820)
    await drag(page, 0, { x: b.x + 60, y: b.y + 90 })
    const front = () => page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('.ink-window').getAttribute('aria-label'), [b.x + 200, b.y + 200])
    assert.match(await front(), /Unknown/)
    await page.screenshot({ path: out('06-dragged-in-front.png') })
    await page.mouse.click(b.x + 335, b.y + 120)
    assert.match(await front(), /Marta/, 'click brings it to the front')
    // A drag that starts on a control or in the messages does nothing
    const before = await windowBox(page, 1)
    for (const target of ['.window-button.call', '.messages', 'textarea']) {
      const t = await page.locator('.open-window').nth(1).locator(target).boundingBox()
      await page.mouse.move(t.x + 10, t.y + 10)
      await page.mouse.down()
      await page.mouse.move(t.x - 90, t.y + 60, { steps: 6 })
      await page.mouse.up()
      await wait(page, 100)
      assert.deepEqual(await windowBox(page, 1), before, `no drag from ${target}`)
    }

    // Writing
    const field = page.locator('.open-window').nth(1).locator('textarea')
    const x = await playerX(page)
    assert.ok(Number.isFinite(x), 'found the player')
    await field.click()
    await page.screenshot({ path: out('07-focus.png') })
    await page.keyboard.type('dddd aaad w https://prehog.dev/tour', { delay: 25 })
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.type('second line')
    await page.keyboard.press('Enter')
    assert.equal(await field.inputValue(), '')
    await page.keyboard.type('dddd', { delay: 60 })
    await wait(page)
    assert.equal(await playerX(page), x, 'the hedgehog stays where it is')
    assert.equal(await page.locator('.message p').last().textContent(), 'dddd aaad w https://prehog.dev/tour\nsecond line')
    assert.ok(await page.locator('.open-window').nth(1).locator('.messages').evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight < 2))
    // It comes back if it can't be sent
    await page.evaluate(() => (window.__mock.failSends = true))
    await page.locator('.open-window').nth(1).getByRole('button', { name: 'Send' }).click()
    await wait(page)
    assert.equal(await field.inputValue(), 'dddd')
    assert.ok(await page.getByRole('alert').isVisible())
    assert.ok(await field.evaluate((e) => e === document.activeElement))
    await page.locator('.ink-window').last().screenshot({ path: out('08-not-sent.png') })

    // A smaller screen
    await page.setViewportSize({ width: 900, height: 560 })
    await wait(page)
    for (const i of [0, 1]) inside(await windowBox(page, i), 900, 560)
    return page
  },
  async mobile() {
    const page = await open(browser, { width: 390, height: 844, touch: true, dpr: 2 })
    await sign(page).tap()
    await wait(page)
    await page.screenshot({ path: out('10-mobile-chats.png') })
    await person(page, 'Marta').tap()
    await wait(page, 500)
    await page.screenshot({ path: out('11-mobile-chat.png') })
    const clear = async () => {
      const sheet = await page.locator('.open-window:not([data-behind])').boundingBox()
      for (const other of ['.framing-switcher', '.tc > button', '.pad']) {
        const o = await page.locator(other).first().boundingBox().catch(() => null)
        if (o) assert.ok(sheet.y + sheet.height + 6 <= o.y, `clear of ${other}`)
      }
      assert.ok(sheet.x >= 0 && sheet.x + sheet.width <= 390)
    }
    await clear()
    const field = page.locator('textarea')
    assert.ok(Number.parseFloat(await field.evaluate((e) => getComputedStyle(e).fontSize)) >= 16)
    for (const target of ['.window-button.call', '.composer .ink-button']) {
      const hit = await page.locator(target).evaluate((e) => { const r = e.getBoundingClientRect(); const extra = Number.parseFloat(getComputedStyle(e, '::before').top) || 0; return [r.width - extra * 2, r.height - extra * 2] })
      assert.ok(hit.every((v) => v >= 44), `${target} ${hit}`)
    }
    await field.fill('On my way')
    await page.getByRole('button', { name: 'Send' }).tap()
    await wait(page)
    assert.equal(await page.locator('.message p').last().textContent(), 'On my way')
    assert.ok(await field.evaluate((e) => e === document.activeElement), 'the keyboard stays open')
    await field.evaluate((e) => e.blur())
    // Folded: the street and the sign are back
    await page.getByRole('button', { name: 'Fold up' }).tap()
    await wait(page)
    await page.screenshot({ path: out('12-mobile-folded.png') })
    await pick(page, 'Unknown User')
    assert.equal(await page.locator('.open-window').count(), 2)
    assert.equal(await page.locator('.open-window:not([data-behind])').count(), 1)
    await clear()
    await page.getByRole('button', { name: /^Call / }).tap()
    await wait(page, 500)
    await page.screenshot({ path: out('13-mobile-call-preparing.png') })
    await clear()
    await noOverlap(page, '.controls button')
    await facesApart(page)
    await page.getByRole('button', { name: 'Start call' }).tap()
    await wait(page, 600)
    await page.screenshot({ path: out('14-mobile-call-awaiting.png') })
    await setCall(page, { status: 'in-progress', startedAt: Date.now() - 83000, myAudio: true, theirAudio: true })
    await wait(page, 1200)
    await page.screenshot({ path: out('15-mobile-call-in-progress.png') })
    await page.getByRole('button', { name: 'End call' }).tap()
    await wait(page, 400)
    assert.ok(await page.getByRole('region', { name: 'Chat with Unknown User' }).isVisible(), 'back to the chat')
    return page
  },
  async small() {
    // The other views, the smallest phone, and a phone on its side.
    const page = await open(browser, { width: 390, height: 844, touch: true, dpr: 1, framing: 'b' })
    await pick(page, 'Marta')
    await page.screenshot({ path: out('16-mobile-full-street.png') })
    const jump = await page.locator('.tc > button').boundingBox()
    const sheet = await windowBox(page)
    assert.ok(sheet.y + sheet.height < jump.y)
    await page.setViewportSize({ width: 320, height: 568 })
    await wait(page)
    await page.getByRole('button', { name: /^Call / }).tap()
    await wait(page, 500)
    await page.screenshot({ path: out('17-320-call.png') })
    await noOverlap(page, '.controls button')
    await facesApart(page)
    await page.setViewportSize({ width: 844, height: 390 })
    await wait(page)
    inside(await windowBox(page, 0), 844, 390)
    inside(await windowBox(page, 1), 844, 390)
    await page.screenshot({ path: out('18-landscape.png') })
    return page
  },
  async call() {
    const page = await open(browser, { width: 1280, height: 820, dpr: 2 })
    const shot = (name) => page.locator('.call-window').screenshot({ path: out(name) })
    await pick(page, 'Unknown User')
    await page.getByRole('button', { name: /^Call / }).click()
    await wait(page, 500)
    await page.screenshot({ path: out('20-call-preparing.png') })
    await noOverlap(page, '.controls button')
    await facesApart(page)
    const face = await page.locator('[data-whos=my-view] .face').boundingBox()
    const pip = await page.locator('.view[data-whos=my-view]').boundingBox()
    const text = await page.locator('[data-whos=my-view] [data-slot=avatar-fallback]').evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { width: b.width, height: b.height } })
    assert.ok(text.width < face.width * 0.8 && text.height < face.height, 'initials fit in the circle')
    assert.ok(face.y > pip.y && face.y + face.height < pip.y + pip.height)
    await aa(page, ['.state', '.stage .caption', '[data-whos=my-view] .caption', '.controls .gold', '.controls .coral'])
    await page.getByRole('button', { name: 'Choose microphone' }).click()
    await wait(page)
    await page.screenshot({ path: out('21-call-devices.png'), clip: { x: 800, y: 0, width: 480, height: 620 } })
    await page.keyboard.press('Escape')
    await wait(page)
    await page.getByRole('button', { name: 'Start call' }).click()
    await wait(page, 700)
    await shot('22-call-awaiting.png')
    await setCall(page, { status: 'in-progress', startedAt: Date.now() - 83000, myAudio: true, theirAudio: false })
    await wait(page, 1300)
    await shot('23-call-in-progress.png')
    await setCall(page, { myAudio: false, theirAudio: true })
    await wait(page)
    await shot('24-call-muted.png')
    await page.getByRole('button', { name: 'End call' }).click()
    await wait(page)
    assert.equal(await page.locator('.call-window').count(), 0)
    // Somebody with a long name calls. The server doesn't know where to put the window.
    await page.evaluate(() => window.__mock.set((s) => ({ activeCall: { them: 'u3', role: 'participant', status: 'awaiting-response' }, panels: window.__mock.openPanel(s, { type: 'rtc' }, { x: 0, y: 0 }) })))
    await wait(page, 700)
    inside(await windowBox(page, 1), 1280, 820)
    await shot('25-call-incoming.png')
    await page.getByRole('button', { name: 'Accept' }).click()
    await wait(page, 600)
    assert.ok(await page.getByRole('button', { name: 'End call' }).isVisible())
    return page
  },
}
const results = await Promise.allSettled(Object.entries(runs).filter(([k]) => !only || k === only).map(async ([name, run]) => {
  const page = await run()
  console.log(name, 'ok', page.errors.slice(0, 5))
}))
for (const r of results) if (r.status === 'rejected') console.log('FAIL', r.reason.stack.slice(0, 700))
await browser.close()
