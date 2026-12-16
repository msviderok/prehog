import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const fixture = readFileSync('/tmp/prehog-engine-checkdir', 'utf8').trim()
const { chromium } = createRequire(join(fixture, 'package.json'))('playwright-core')
const d = new URL('.', import.meta.url).pathname
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1480, height: 1000 } })
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
await p.goto('file://' + d + 'mockup.html')
const shot = n => p.locator('#screen').screenshot({ path: `${d}s-${n}.png` })
const set = (n, v) => p.check(`input[name=${n}][value="${v}"]`)
const game = () => p.locator('.game').click({ position: { x: 5, y: 5 } })
await shot('normal')
await p.locator('.sw').nth(5).click(); await p.mouse.move(700, 400); await shot('syncing')
await p.waitForTimeout(1700); await shot('differs')
await set('scn', 'sheet'); await shot('sheet')
await set('scn', 'license'); await shot('license')
await set('scn', 'search'); await shot('search')
await set('scn', 'normal')
// widen both rails to max, then tablet
for (const [h, dx] of [['l', 300], ['r', -300]]) { const bb = await p.locator(`[data-handle=${h}]`).boundingBox(); await p.mouse.move(bb.x + 2, 500); await p.mouse.down(); await p.mouse.move(bb.x + dx, 500, { steps: 5 }); await p.mouse.up() }
await game(); await p.keyboard.press('2'); await shot('tablet-max-rails')
await p.keyboard.press('3'); await shot('phone-max-rails')
await p.keyboard.press('1'); await shot('fit-max-rails')
await p.locator('[data-key=search]').focus(); await shot('search-focus')
await set('w','1440'); await game(); await p.keyboard.press('`'); await shot('play'); await p.keyboard.press('`'); await shot('edit')
console.log(errs); await b.close()
