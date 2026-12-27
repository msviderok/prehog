// Clicks every button on every screen of the phone and around it, with a real mouse, in T3's sandbox, each in a fresh page.
// It has to be on top, and something has to change. node crawl.mjs [part parts]
import { chromium, open, pool } from './viewers.mjs'
const [part = 0, parts = 1] = process.argv.slice(2).map(Number)
const WIDE = [1280, 800], TALL = [390, 844], SMALL = [844, 390]
const click = (selector) => new Function(`document.querySelector('${selector}').click()`)
const STATES = [
  ['home', 'app=home', WIDE], ['home, guest', 'app=home&guest', WIDE], ['home, voiceover', 'app=home&voiceReady', WIDE],
  ['chats', 'app=chats', WIDE], ['new people', 'app=chats', WIDE, click('[data-tab=new]')], ['chats, guest', 'app=chats&guest', WIDE],
  ['chat', 'app=chat:quill', WIDE], ['chat, typed', 'app=chat:quill', WIDE, () => (document.querySelector('textarea').value = 'hello')], ['chat during a call', 'app=call', WIDE, () => mock.go({ app: 'chat', id: 'max' })],
  ['call', 'app=call', WIDE], ['call, coming in', 'app=home', WIDE, () => mock.ring()], ['ping', 'app=ping', WIDE], ['pinged', 'app=ping', WIDE, click('[data-act=ping]')],
  ['account', 'app=account', WIDE], ['account, guest', 'app=account&guest', WIDE], ['map', 'app=map', WIDE], ['map, scanned', 'app=browser:1', WIDE, () => mock.go({ app: 'map' })],
  ['browser, empty', 'app=browser', WIDE], ['browser, list', 'app=browser:1', WIDE, () => mock.go({ app: 'browser' })], ['site', 'app=browser:1', WIDE], ['post', 'app=browser:1:0', WIDE],
  ['site, new message', 'app=browser:1', WIDE, () => mock.message()], ['street, new message', '', WIDE, () => mock.message()],
  ['street', 'at=2400', WIDE], ['at a sign', 'at=1205', WIDE], ['at stage 5', 'at=4852', WIDE], ['call strip', 'app=call', WIDE, () => mock.close()], ['call strip, coming in', '', WIDE, () => mock.ring()],
  ['chat window', 'app=chat:quill', WIDE, click('[data-act=chat-classic]')], ['call window', 'app=call', WIDE, click('[data-act=call-classic]')],
  ['chat in a window, phone open', 'app=chat:quill', WIDE, () => { document.querySelector('[data-act=chat-classic]').click(); mock.open({ app: 'chat', id: 'quill' }) }], ['call in a window, phone open', 'app=call', WIDE, () => { document.querySelector('[data-act=call-classic]').click(); mock.open({ app: 'call' }) }],
  ['full call', 'app=call', WIDE, click('[data-act=call-full]')], ['big browser', 'app=browser:1', WIDE, click('[data-act=expand]')], ['big post', 'app=browser:1:0', WIDE, click('[data-act=expand]')],
  ['big browser, new message', 'app=browser:1', WIDE, () => { document.querySelector('[data-act=expand]').click(); mock.message() }], ['big browser, call coming in', 'app=browser:1', WIDE, () => { document.querySelector('[data-act=expand]').click(); mock.ring() }],
  ['chat on 1024', 'app=chat:quill&at=1205', [1024, 768]],
  ['tall, street', 'at=1205', TALL], ['tall, home', 'app=home', TALL], ['tall, chats', 'app=chats', TALL], ['tall, chat', 'app=chat:quill', TALL], ['tall, call', 'app=call', TALL], ['tall, call strip', 'app=call', TALL, () => mock.close()], ['tall, new message', '', TALL, () => mock.message()], ['tall, site', 'app=browser:1', TALL], ['tall, map', 'app=map', TALL],
  ['on its side, home', 'app=home', SMALL], ['on its side, call', 'app=call', SMALL], ['on its side, chat', 'app=chat:quill', SMALL], ['on its side, site', 'app=browser:1', SMALL],
].filter((_, i) => i % parts === part)

const VISIBLE = { visibilityProperty: true, opacityProperty: true }
/** The buttons a person can see. */
const buttons = (VISIBLE) => [...document.querySelectorAll('#game button')].filter((x) => x.checkVisibility(VISIBLE) && !x.closest('[inert]')).map((x) => ({ key: x.dataset.key ? `[data-key="${x.dataset.key}"]` : x.id ? `#${x.id}` : `[data-act="${x.dataset.act}"]`, on: x.matches('[aria-selected=true], [aria-pressed=true][data-site]'), label: x.getAttribute('aria-label') ?? x.textContent.trim().slice(0, 28) }))
/** Everything a person can tell apart: words, places, colors, icons, the focus. Not what moves by itself. */
const look = (VISIBLE) => {
  const out = []
  for (const x of document.querySelectorAll('#game *')) {
    if ((x.closest('#world') && !x.closest('#hog .body')) || x.closest('.wallpaper, #clock, [data-duration]') || !x.checkVisibility(VISIBLE)) continue
    const r = x.getBoundingClientRect(), s = getComputedStyle(x)
    out.push(x.closest('#hog') ? `hog ${s.transform}` : [x.tagName, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), s.backgroundColor, s.color, x.childElementCount ? '' : x.textContent, x.getAttribute('d') ?? ''].join('|'))
  }
  if (document.activeElement?.matches('textarea')) out.push('typing')
  return out
}

const browser = await chromium.launch({ channel: 'chrome' })
let failed = 0, clicked = 0
async function start([, query, [width, height], prepare]) {
  const v = await open(browser, `bare&${query}`, { viewer: 't3', width, height })
  if (prepare) { await v.game.evaluate(prepare); await v.page.waitForTimeout(450) } else await v.page.waitForTimeout(150)
  return v
}
await pool(3, STATES.map((state) => async () => {
  const first = await start(state)
  const list = await first.game.evaluate(buttons, VISIBLE)
  await first.page.close()
  if (!list.length) { failed++; console.log(`FAIL ${state[0]}: no buttons at all`) }
  await pool(4, list.filter((b) => !b.on).map((b) => async () => {
    const { page, game } = await start(state)
    const spot = await game.evaluate(([key, VISIBLE]) => {
      const x = [...document.querySelectorAll(`#game ${key}`)].find((x) => x.checkVisibility(VISIBLE) && !x.closest('[inert]'))
      if (!x) return null
      x.scrollIntoView({ block: 'nearest' })
      const r = x.getBoundingClientRect(), at = [r.x + r.width / 2, r.y + r.height / 2], hit = document.elementFromPoint(...at)
      return { at, on: x.contains(hit), note: !!hit?.closest('.note'), by: hit && (hit.id || hit.getAttribute('class') || hit.tagName), inside: r.right <= innerWidth + 1 && r.x >= -1 }
    }, [b.key, VISIBLE])
    // A new message lies over the top of the phone for five seconds, like on any phone.
    if (spot && !spot.on && spot.note) return page.close()
    let bad = !spot ? 'gone' : !spot.on ? `covered by ${spot.by}` : !spot.inside ? 'partly outside' : ''
    if (!bad) {
      const before = new Set(await game.evaluate(look, VISIBLE))
      await page.mouse.move(...spot.at); await page.mouse.down(); await page.mouse.up()
      await page.waitForTimeout(110)
      const soon = await game.evaluate(look, VISIBLE)
      await page.waitForTimeout(330)
      const later = await game.evaluate(look, VISIBLE)
      const n = (after) => after.filter((x) => !before.has(x)).length + [...before].filter((x) => !after.includes(x)).length
      if (page.errors.length) bad = page.errors[0]
      else if (Math.max(n(soon), n(later)) < 1) bad = 'nothing happens'
    }
    clicked++
    if (bad) { failed++; console.log(`FAIL ${state[0]}: ${b.label} (${bad})`) }
    await page.close()
  }))
}))
await browser.close()
console.log(`${clicked} buttons clicked on ${STATES.length} screens, ${failed ? failed + ' failed' : 'all good'}`)
process.exit(failed ? 1 : 0)
