// Plays mockup.html with real keys and a real mouse, inside T3's sandbox. node verify.mjs
import { mkdirSync } from 'node:fs'
import { chromium, open, pool } from './viewers.mjs'
const out = new URL('shots/', import.meta.url).pathname
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
let failed = 0
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : more) }

async function start(query, options = {}) {
  const { page, game: f } = await open(browser, `bare&${query}`, { viewer: 't3', ...options })
  page.on('pageerror', (e) => check('no errors', false, e.message))
  // In a viewer the keys go to the page after the first click, like with every embedded page.
  if (!/app=/.test(query)) await page.mouse.click(4, 4)
  const get = (fn) => f.evaluate(fn)
  const key = () => get(() => document.activeElement?.dataset?.key ?? document.activeElement?.tagName)
  const route = () => get(() => { const r = mock.S.stack.at(-1); return [r.app, r.id ?? r.stage, r.post].filter((x) => x !== undefined).join(':') })
  const press = async (...keys) => { for (const k of keys) { await page.keyboard.press(k); await page.waitForTimeout(60) } }
  const until = async (fn) => { const t = Date.now(); while (Date.now() - t < 3000 && !(await fn())) await page.waitForTimeout(30); return Date.now() - t }
  return { page, f, get, key, route, press, until, click: (s) => f.click(s), shot: (n) => page.screenshot({ path: `${out}${n}.png` }) }
}

const plays = {
  async home() {
    const { page, get, key, press, route, click } = await start('at=2400')
    await page.keyboard.down('d'); await page.waitForTimeout(300); await page.keyboard.up('d')
    const x = await get(() => mock.me.x)
    check('D walks', x > 2450, x)
    await press('Tab'); check('Tab opens', await get(() => mock.S.open)); check('starts on Chats', (await key()) === 'chats', await key())
    const trail = []
    for (const k of ['d', 'd', 's', 'a', 'a', 'w', 'w', 'ArrowDown']) { await press(k); trail.push(await key()) }
    check('WASD and arrows move around', /^browser,ping,engine,sound,account,chats,map,(chats|browser)$/.test(trail.join()), trail.join())
    check('the hog stands still', (await get(() => mock.me.x)) === x)
    await get(() => document.querySelector('[data-key=sound]').focus()); await press('e'); check('E switches the sound on and stays there', (await get(() => mock.S.sound)) && (await key()) === 'sound', await key())
    await press('p'); check('P puts it away', !(await get(() => mock.S.open)))
    await press('p'); check('P opens it', await get(() => mock.S.open))
    await press('m'); check('M goes to the map', (await route()) === 'map')
    await press('Escape'); check('Esc goes back', (await route()) === 'home'); await press('Escape'); check('Esc closes', !(await get(() => mock.S.open)))
    await press('Tab'); const seen = new Set(); for (let i = 0; i < 14; i++) { await press('Tab'); seen.add(await key()) }
    check('Tab stays on the phone', !seen.has('BODY') && seen.size === 10, [...seen].join())
    await page.mouse.click(300, 300); check('a click on the street closes it', !(await get(() => mock.S.open)))
    await page.waitForTimeout(350); await click('#peek'); check('the corner opens it', await get(() => mock.S.open))
    await page.waitForTimeout(400); await click('[data-act=home]'); check('the home button on the home screen puts it away', !(await get(() => mock.S.open)))
  },
  async camera() {
    const { page, get, press } = await start('at=2600')
    const middle = () => get(() => { const hog = document.querySelector('#hog').getBoundingClientRect(); return hog.x + hog.width / 2 })
    await page.waitForTimeout(300); check('the hog is in the middle', Math.abs((await middle()) - 720) < 4, await middle())
    await press('Tab'); await page.waitForTimeout(1100); check('and in the middle of what the phone leaves', Math.abs((await middle()) - (1440 - 438) / 2) < 6, await middle())
    await press('Escape'); await page.waitForTimeout(1100); check('and back', Math.abs((await middle()) - 720) < 6, await middle())
  },
  async scan() {
    const { page, get, key, press, route, shot, click, until } = await start('at=1240')
    await page.waitForTimeout(300); await press('e'); await until(async () => (await route()) === 'scan:1'); check('the camera is on', (await route()) === 'scan:1', await route()); await page.waitForTimeout(420); await shot('scan-1')
    await until(() => get(() => !!document.querySelector('.camera[data-found]'))); await page.waitForTimeout(260); await shot('scan-2'); await until(async () => (await route()) === 'browser:1'); check('the site opens', (await route()) === 'browser:1', await route()); check('on the page', (await key()) === 'page', await key())
    for (let i = 0; i < 6 && !/^post/.test(await key()); i++) { await press('s'); await page.waitForTimeout(350) }
    check('S reads down to the first post', (await key()) === 'post-0', await key())
    await press('e'); check('E opens the post', (await route()) === 'browser:1:0', await route())
    for (let i = 0; i < 3; i++) { await press('s'); await page.waitForTimeout(350) }
    check('S scrolls the post', (await get(() => document.querySelector('.page').scrollTop)) > 250)
    await click('[data-act=expand]'); await page.waitForTimeout(300); await shot('big-browser')
    check('it goes full screen', await get(() => !document.querySelector('#big').hidden))
    await page.mouse.move(700, 600); await page.mouse.wheel(0, 500); await page.waitForTimeout(250); const top = await get(() => document.querySelector('#big .page').scrollTop); await get(() => mock.message()); check('a message doesn’t lose your place', top > 100 && (await get(() => document.querySelector('#big .page').scrollTop)) === top, top); await page.waitForTimeout(300); await shot('big-browser-message')
    await press('Escape'); check('Esc brings it back to the phone', await get(() => document.querySelector('#big').hidden && mock.S.open)); check('on the same post', (await route()) === 'browser:1:0', await route())
    await press('Escape'); check('back to the site', (await route()) === 'browser:1'); check('at the post I came from', (await key()) === 'post-0', await key())
    await press('Escape', 'Escape', 'e'); const t = await until(async () => (await route()) === 'browser:1'); check('the second scan is quick', t < 1200, t)
    await press('Escape', 'Escape', 'e', 'Escape'); await page.waitForTimeout(900); check('Esc cancels a scan', !/browser/.test(await route()), await route())
  },
  async chat() {
    const { page, f, get, key, press, route, shot, click } = await start('at=1205&app=chats')
    await get(() => document.querySelector('[data-key=chat-quill]').focus()); await press('e'); check('E opens the chat', (await route()) === 'chat:quill'); check('reading first', (await key()) === 'messages', await key())
    await press('e'); check('E writes', (await key()) === 'field', await key()); await page.keyboard.type('wasd pep'); await press('Enter')
    const last = () => get(() => [...document.querySelectorAll('.message p')].at(-1).textContent)
    check('letters are typed', (await last()) === 'wasd pep', await last()); check('the field keeps the focus', (await key()) === 'field', await key())
    await page.waitForTimeout(1900); check('they answer', /got it/.test(await last()), await last())
    await page.keyboard.type('by mouse'); await click('[data-act=send]'); check('the send button sends', (await last()) === 'by mouse', await last()); check('and you can type on', (await key()) === 'field', await key())
    await press('Escape'); check('Esc stops typing', (await key()) === 'messages', await key())
    await press('p'); await page.waitForTimeout(2100); check('a reply shows in the corner', (await get(() => document.querySelector('.peek .count')?.textContent)) === '1'); check('with who and what', /Quill.*got it/s.test(await get(() => document.querySelector('.note[data-on]')?.textContent ?? '')))
    await click('.note'); check('a click on it opens the chat', (await route()) === 'chat:quill' && (await get(() => mock.S.open)))
    await press('Escape'); await get(() => mock.go({ app: 'map' })); await get(() => mock.message()); await page.waitForTimeout(300); check('on another app it shows on the phone', await get(() => !!document.querySelector('.glass .note[data-on]'))); await click('.note'); check('and opens there too', (await route()) === 'chat:quill'); await press('Escape'); check('Esc goes back to where I was', (await route()) === 'map', await route())
    await get(() => mock.go({ app: 'chat', id: 'quill' })); await click('[data-act=chat-classic]'); await page.waitForTimeout(250)
    check('it pops out into a window', await get(() => !!document.querySelector('.chat-window') && !mock.S.open))
    const bar = f.locator('.window-bar .who'), box = await bar.boundingBox(); await page.mouse.move(box.x + 20, box.y + 10); await page.mouse.down(); await page.mouse.move(box.x - 180, box.y + 130, { steps: 5 }); await page.mouse.up()
    const after = await bar.boundingBox(); check('the window drags', Math.abs(after.x - box.x + 200) < 3 && Math.abs(after.y - box.y - 120) < 3, JSON.stringify(after)); await shot('classic-chat')
    const beside = () => get(() => document.querySelector('.chat-window').getBoundingClientRect().right <= document.querySelector('.case').getBoundingClientRect().left)
    const drag = async (by) => { const at = await bar.boundingBox(); await page.mouse.move(at.x + 20, at.y + 10); await page.mouse.down(); await page.mouse.move(at.x + 20 + by, at.y + 10, { steps: 5 }); await page.mouse.up() }
    await drag(900); const right = (await bar.boundingBox()).x
    await get(() => mock.open({ app: 'map' })); await page.waitForTimeout(500); check('the phone doesn’t cover it', await beside())
    await get(() => mock.close()); await page.waitForTimeout(500); check('and it goes back to its place', Math.abs((await bar.boundingBox()).x - right) < 3)
    await get(() => mock.open()); await page.waitForTimeout(500); await drag(900); check('it can’t be dragged under the phone', await beside()); await get(() => mock.close())
    await click('[data-act=chat-return]'); check('and goes back', (await get(() => mock.S.open && !document.querySelector('.chat-window'))) && (await route()) === 'chat:quill')
  },
  async call() {
    const { page, get, key, press, route, shot, click } = await start('at=1205&app=chat:quill')
    await click('[data-act=call]'); await page.waitForTimeout(300); await shot('call-ringing'); await page.waitForTimeout(2200); check('they answer', (await get(() => mock.S.call?.state)) === 'live')
    await click('[data-act=cam]'); check('the camera shows you', await get(() => !!document.querySelector('.my-view[data-live] .face-pic')))
    await press('Escape'); await shot('call-return-strip'); check('the call stays on top of the chat', (await route()) === 'chat:quill' && (await get(() => !!document.querySelector('.return'))))
    await press('p'); await page.waitForTimeout(300); await shot('call-pill'); check('closed, it is a strip in the corner', await get(() => !document.querySelector('#pill').hidden && document.querySelector('#peek').hasAttribute('data-away')))
    await click('#pill [data-act=mic]'); check('mute works there', (await get(() => mock.S.call.mic)) === false)
    await click('#pill [data-act=open-call]'); check('and it opens the call', (await route()) === 'call')
    await click('[data-act=call-classic]'); await page.waitForTimeout(250); await shot('classic-call'); check('call in a window', await get(() => !!document.querySelector('.call-window') && !mock.S.open))
    await click('#windows [data-act=call-return]'); await click('[data-act=call-full]'); await page.waitForTimeout(250); await shot('full-call'); check('call full screen', await get(() => !document.querySelector('#big').hidden))
    await press('Escape'); check('and back', (await route()) === 'call' && (await get(() => mock.S.open))); await click('.phone [data-act=end]'); check('it ends', (await get(() => mock.S.call)) === null && (await route()) === 'chat:quill', await route())
    await press('p'); await get(() => mock.ring()); await page.waitForTimeout(300); await shot('call-incoming'); await click('#pill [data-act=answer]'); check('answering opens the phone', (await get(() => mock.S.open && mock.S.call.state)) === 'live')
    await click('.phone [data-act=end]'); await get(() => mock.ring()); check('a call on the open phone starts on Answer', (await key()) === 'answer', await key())
  },
  /** Nothing is wider than the phone, on any screen of it. */
  async fits() {
    await pool(3, [[1440, 900], [1024, 768], [600, 900], [390, 844], [320, 568], [844, 390]].map(([width, height]) => async () => {
      const { page, f, get } = await start('at=1205&voiceReady', { width, height }), bad = []
      await get(() => mock.open()); await page.waitForTimeout(600)
      for (const r of [{ app: 'home' }, { app: 'chats' }, { app: 'chat', id: 'max' }, { app: 'ping' }, { app: 'account' }, { app: 'map' }, { app: 'browser' }, { app: 'browser', stage: 1 }, { app: 'browser', stage: 1, post: 1 }, { app: 'browser', stage: 3 }, { app: 'browser', stage: 3, note: true }, { app: 'call' }]) {
        const found = await f.evaluate((r) => {
          if (r.app === 'call') mock.ring(); mock.open(r)
          if (r.note) mock.message()
          const glass = document.querySelector('.glass').getBoundingClientRect(), wide = []
          for (const x of document.querySelectorAll('#screen *, .talk-bar *, .glass .note')) { const b = x.getBoundingClientRect(); if (b.width && !x.closest('.wallpaper, svg, .face-pic, .camera, .field') && !x.matches('.wallpaper') && (b.right > glass.right + 1 || b.left < glass.left - 1)) wide.push(x.className || x.tagName) }
          for (const x of document.querySelectorAll('.empty-note, .controls')) if (x.scrollHeight > x.clientHeight + 1) wide.push('tall ' + x.className)
          return wide
        }, r)
        if (found.length) bad.push(JSON.stringify(r) + found.slice(0, 3))
      }
      if (width === 320) await page.screenshot({ path: out + 'fits-320.png' })
      check(`fits ${width}x${height}`, !bad.length, bad.join(' | '))
      await page.close()
    }))
  },
  async calm() {
    const { page, get, press } = await start('at=1240', { reducedMotion: 'reduce' })
    await press('e'); await page.waitForTimeout(250); check('reduced motion: the phone doesn’t slide', (await get(() => getComputedStyle(document.querySelector('.phone')).transform)) === 'none'); await page.waitForTimeout(1500); check('reduced motion: scanning works', await get(() => mock.S.stack.at(-1).app === 'browser'))
  },
}
await Promise.all(Object.entries(plays).map(([name, play]) => play().catch((e) => check(name, false, e.message.split('\n')[0]))))
await browser.close()
console.log(failed ? `${failed} failed` : 'all good')
process.exit(failed ? 1 : 0)
