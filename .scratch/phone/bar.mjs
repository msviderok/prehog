// Clicks every button of the bar with a real mouse, in every viewer. Something has to happen, and it has to be visible. node bar.mjs [part parts]
import { chromium, open, changed, pool } from './viewers.mjs'
const browser = await chromium.launch({ channel: 'chrome' })
let failed = 0
const say = (name, ok, more) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name.padEnd(58), more) }

const is = (key, value) => new Function(`return mock.S.${key} === ${JSON.stringify(value)} && mock.S.open`)
const screen = (w, h) => new Function(`return innerWidth === ${w} && innerHeight === ${h}`)
const seen = (selector) => new Function(`return [...document.querySelectorAll('${selector}')].some((x) => x.checkVisibility({ visibilityProperty: true, opacityProperty: true }))`)
const BUTTONS = {
  iHog: is('model', 'ihog'), Hog: is('model', 'hog'), Post: is('model', 'post'), Hawk: is('model', 'hawk'),
  Fit: null, 1440: screen(1440, 900), 1280: screen(1280, 800), 1024: screen(1024, 768), 600: screen(600, 900), 390: screen(390, 844), 'On its side': screen(844, 390),
  Guest: seen('.app .shut'), 'Voiceover app': seen('[data-key=voice]'), 'Incoming message': seen('.note[data-on]'), 'Incoming call': seen('.pill, .controls.ringing-in'),
}

/** One click, with a picture before and after. */
async function press({ page, game, shell }, label, name) {
  const button = shell.locator('#bar button', { hasText: new RegExp(`^${label}$`) })
  const active = (await button.getAttribute('aria-pressed')) === 'true' && (await game.evaluate(() => mock.S.open || false))
  const size = await shell.evaluate((l) => document.querySelector('#bar [data-set=size] [aria-pressed=true]')?.textContent === l, label)
  const top = await shell.evaluate(() => document.querySelector('#bar').getBoundingClientRect().bottom)
  const { width, height } = page.viewportSize(), clip = { x: 0, y: top, width, height: height - top }
  const errors = page.errors.length
  const before = await page.screenshot({ clip })
  await page.waitForTimeout(160)
  const idle = changed(before, await page.screenshot({ clip }))
  await button.click()
  await page.waitForTimeout(560)
  const now = changed(before, await page.screenshot({ clip }))
  const works = BUTTONS[label] ? await game.evaluate(BUTTONS[label]) : true
  const visible = active || size || now > Math.max(0.25, idle * 3)
  const error = page.errors[errors]
  say(`${name}: ${label}`, works && visible && !error, error ?? `${now.toFixed(1)}% of the picture changes${active || size ? ' (it was on already)' : ''}${works ? '' : ', but not to what the button says'}`)
}

const PANEL = { width: 720, height: 980 }, WIDE = { width: 1500, height: 900 }
const jobs = []
// A fresh page for every button, with the phone still put away.
for (const [name, options] of [['T3 panel', { viewer: 't3', ...PANEL }], ['T3 wide', { viewer: 't3', ...WIDE }]])
  for (const label of Object.keys(BUTTONS)) jobs.push(async () => { const v = await open(browser, 'at=1205', options); await press(v, label, name); await v.page.close() })
// After each other, while the phone shows a website.
const labels = Object.keys(BUTTONS), rows = [labels.slice(0, 5), labels.slice(5, 11), [...labels.slice(11).filter((l) => l !== 'Guest'), 'Guest']]
for (const [name, options] of [['T3 panel, in a row', { viewer: 't3', ...PANEL }], ['inline preview, in a row', { viewer: 'inline', width: 1100, height: 800 }], ['file, in a row', WIDE], ['file, tall, in a row', { width: 500, height: 900 }]])
  for (const row of rows) jobs.unshift(async () => { const v = await open(browser, name.startsWith('inline') ? '' : 'at=1205&app=browser:1', options); for (const label of row) await press(v, label, name); await v.page.close() })

// The bar gives the keys back to the game, and follows what happens on the phone.
jobs.unshift(async () => {
  const { page, game, shell } = await open(browser, 'at=1205', { viewer: 't3', ...PANEL })
  const pressed = (label) => shell.locator('#bar button', { hasText: new RegExp(`^${label}$`) }).getAttribute('aria-pressed')
  await shell.click('text=Hawk'); await page.waitForTimeout(450)
  await page.keyboard.press('Escape'); await page.waitForTimeout(250)
  say('T3 panel: Esc works right after a click on the bar', !(await game.evaluate(() => mock.S.open)), '')
  await page.keyboard.press('Tab'); await page.waitForTimeout(450)
  say('T3 panel: Tab opens the phone', await game.evaluate(() => mock.S.open), '')
  await game.click('[data-key=account]'); await game.click('[data-key=signout]'); await page.waitForTimeout(100)
  say('T3 panel: signing out turns Guest on', (await pressed('Guest')) === 'true', '')
  await game.click('[data-key=account]'); await game.click('[data-key=signin]'); await page.waitForTimeout(100)
  say('T3 panel: signing in turns it off', (await pressed('Guest')) === 'false', '')
  await shell.selectOption('[data-pick=skin]', 'ghost'); await page.waitForTimeout(150)
  say('T3 panel: the skin changes', (await game.evaluate(() => mock.S.skin)) === 'ghost', '')
  await page.close()
})
const [part = 0, parts = 1] = process.argv.slice(2).map(Number)
await pool(5, jobs.filter((_, i) => i % parts === part))
await browser.close()
console.log(failed ? `${failed} failed` : 'all good')
process.exit(failed ? 1 : 0)
