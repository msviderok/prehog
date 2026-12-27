// The phone itself on the real street at /main, as a guest. `node check-shell.mjs`, about 20 s, needs the dev server.
import { createRequire } from 'node:module'
const { chromium } = createRequire('/Users/msv/codeforfun/prehog/package.json')('playwright-core')
const origin = 'http://localhost:3000'
const shot = (name) => new URL(`verification/${name}.png`, import.meta.url).pathname
let failed = 0
const ok = (what, value, note = '') => {
  if (!value) failed++
  console.log(`${value ? 'ok  ' : 'FAIL'} ${what}${value ? '' : ' ' + JSON.stringify(note)}`)
}
const browser = await chromium.launch({ channel: 'chrome' })
async function open({ width, height, touch = false, reducedMotion = 'no-preference' }) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion })
  await context.addInitScript(() => {
    localStorage.setItem('prehog:guest', '1')
    localStorage.setItem('prehog.touchHintSeen', '1')
  })
  // Others edit the same checkout. Their hot updates must not reload a page in the middle of a check.
  await context.routeWebSocket(/localhost:3000/, () => {})
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()))
  await page.goto(origin + '/main', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.hog-phone') && !document.documentElement.hasAttribute('data-booting') && document.querySelector('[data-me]'), undefined, { timeout: 40_000 })
  await page.waitForTimeout(4500)
  page.key = async (key, wait = 120) => (await page.keyboard.press(key), page.waitForTimeout(wait))
  page.at = () => page.evaluate(() => document.activeElement?.dataset?.key ?? document.activeElement?.tagName)
  page.out = () => page.evaluate(() => document.querySelector('.hog-phone').hasAttribute('data-out'))
  page.hog = () => page.evaluate(() => { const r = document.querySelector('[data-me]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y } })
  return page
}

async function wide() {
  const page = await open({ width: 1440, height: 900 })
  await page.screenshot({ path: shot('app-street') })
  const before = await page.hog()
  await page.key('Tab', 700)
  ok('Tab takes the phone out', await page.out())
  ok('focus starts on Chats', (await page.at()) === 'chats', await page.at())
  await page.screenshot({ path: shot('app-home') })
  const after = await page.hog()
  ok('the camera makes room', before.x < 300 || before.x - after.x > 50, { before, after })
  await page.key('d'); ok('D goes right', (await page.at()) === 'browser', await page.at())
  await page.key('s'); ok('S goes down', (await page.at()) === 'sound', await page.at())
  const x = await page.evaluate(() => document.querySelector('.hog-phone .me').style.getPropertyValue('--x'))
  await page.keyboard.down('a'); await page.waitForTimeout(500); await page.keyboard.up('a')
  ok('the hedgehog stands still', x === await page.evaluate(() => document.querySelector('.hog-phone .me').style.getPropertyValue('--x')))
  await page.key('ArrowRight'); await page.key('ArrowRight'); 
  await page.key('e', 200)
  ok('E presses', (await page.evaluate(() => localStorage.getItem('prehog:sound'))) !== null || (await page.locator('.hog-phone .home').count()) === 0)
  await page.key('p', 400); ok('P puts it away', !(await page.out()))
  await page.waitForTimeout(300)
  await page.key('p', 500); ok('P takes it out again', await page.out())
  await page.key('Escape'); await page.key('Escape', 400)
  ok('Esc goes back, then puts it away', !(await page.out()))
  ok('nothing keeps the focus', (await page.at()) === 'BODY', await page.at())
  await page.keyboard.down('d'); await page.waitForTimeout(600); await page.keyboard.up('d')
  const moved = await page.evaluate(() => document.querySelector('[data-me]').dataset.direction)
  await page.key('m', 600)
  ok('M opens the map', (await page.locator('.hog-phone .whole-street').count()) === 1)
  ok('the hedgehog walked', x !== await page.evaluate(() => document.querySelector('.hog-phone .me').style.getPropertyValue('--x')), moved)
  await page.screenshot({ path: shot('app-map') })
  await page.mouse.click(300, 800); await page.waitForTimeout(400)
  ok('a click on the street puts it away', !(await page.out()))
  await page.locator('.hog-corner').click(); await page.waitForTimeout(500)
  ok('the corner takes it out where it was left', (await page.locator('.hog-phone .whole-street').count()) === 1)
  await page.locator('[data-key=chin-home]').click(); await page.waitForTimeout(150)
  await page.locator('[data-key=ping]').click(); await page.waitForTimeout(250)
  ok('Ping asks first', (await page.at()) === 'ping-no', await page.at())
  await page.screenshot({ path: shot('app-ping') })
  await page.key('Escape', 200)
  ok('and goes back to the same tile', (await page.at()) === 'ping', await page.at())
  await page.locator('[data-key=account]').click(); await page.waitForTimeout(250)
  await page.screenshot({ path: shot('app-account') })
  await page.key('e', 700)
  ok('Sign in opens the dialog and puts the phone away', !(await page.out()) && (await page.locator('dialog[open]').count()) === 1)
  await page.screenshot({ path: shot('app-signin') })
  await page.key('Escape', 400)
  // Closed with E on a button: the street must not act on that E.
  await page.key('p', 500); await page.locator('[data-key=chin-home]').click(); await page.waitForTimeout(100)
  for (let i = 0; i < 12; i++) await page.key('Tab', 20)
  ok('Tab stays on the phone', await page.evaluate(() => document.querySelector('.hog-phone').contains(document.activeElement)))
  await page.locator('[data-key=sound]').click()
  ok('the sound switch', (await page.locator('[data-key=sound]').getAttribute('aria-checked')) === 'true')
  await page.locator('[data-key=sound]').click()
  ok('no errors on a wide screen', !page.errors.length, page.errors.slice(0, 5))
  await page.close()
}
async function tall() {
  const page = await open({ width: 390, height: 844, touch: true })
  await page.screenshot({ path: shot('app-tall-street') })
  await page.locator('.console [data-key=phone]').tap(); await page.waitForTimeout(600)
  ok('the console has a phone button', await page.out())
  const box = await page.locator('.hog-phone').boundingBox()
  ok('the phone is the screen', box.width === 390 && box.height === 844, box)
  await page.screenshot({ path: shot('app-tall-home') })
  await page.locator('[data-key=chin-close]').tap(); await page.waitForTimeout(400)
  ok('X puts it away', !(await page.out()))
  ok('no errors on a tall screen', !page.errors.length, page.errors.slice(0, 5))
  await page.close()
}
async function side() {
  const page = await open({ width: 844, height: 390, touch: true })
  await page.screenshot({ path: shot('app-side-street') })
  await page.locator('.hog-corner').tap(); await page.waitForTimeout(600)
  ok('on its side the corner opens it', await page.out())
  await page.screenshot({ path: shot('app-side-home') })
  ok('no errors on its side', !page.errors.length, page.errors.slice(0, 5))
  await page.close()
}
const which = process.argv.slice(2)
const parts = { wide, tall, side }
await Promise.all(Object.entries(parts).filter(([n]) => !which.length || which.includes(n)).map(([name, part]) => part().catch((e) => { failed++; console.log('FAIL', name, e.message.split('\n').slice(0, 4).join(' | ')) })))
await browser.close()
console.log(failed ? `${failed} failed` : 'all good')
process.exit(failed ? 1 : 0)
