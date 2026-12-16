// Spike runner: real hall modules from port 3000, editor bundle in a shadow root.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const fixture = readFileSync('/tmp/prehog-engine-checkdir', 'utf8').trim()
const { chromium } = createRequire(join(fixture, 'package.json'))('playwright-core')
const refs = readFileSync(join(fixture, 'refs.json'), 'utf8')
const origin = 'http://localhost:3000', dist = new URL('./dist/', import.meta.url).pathname
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()))
await page.routeWebSocket(/^ws:\/\/localhost:3000\/\?token=/, s => s.send(JSON.stringify({ type: 'connected' })))
await page.route(origin + '/spike/*', r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(dist + new URL(r.request().url()).pathname.slice(7)) }))
await page.route(origin + '/personal*', r => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;--ph-mustard-yellow:yellow}</style>
<div data-game-frame class="contents"><main class="w-screen h-screen" style="width:1120px">
<div class="pp-root"><div tabindex="0" class="pp-viewport"><div class="pp-world"></div></div></div></main></div>
<div id="engine-host"></div>
<script type="module">
import '/src/styles/index.css'
import {createHallEngine} from '/src/routes/_authed/personal/-hall/engine.ts'
import '/src/routes/_authed/personal/-hall/personal.css'
import {assets} from '/src/routeAssets.gen.ts'
const refs = Object.fromEntries(Object.entries(${refs}).map(([k, t]) => [k, document.createElement(t)]))
Object.assign(refs, {root:document.querySelector('.pp-root'),vp:document.querySelector('.pp-viewport'),world:document.querySelector('.pp-world')})
window.hall = createHallEngine(refs, {onExit(){}})
const textures = Object.values(assets['/_authed/tour/']).filter(a => /^(Wood|Brick|Stone|Tile)_.*(128x128|256x256).png$/.test(a.name)).map(a => ({name:a.name, src:a.url ?? a.src}))
const {mount} = await import('/spike/spike.js')
mount(document.getElementById('engine-host'), document.querySelector('.pp-floor'), textures)
window.ready = true
</script>` }))
await page.goto(origin + '/personal'); await page.waitForFunction(() => window.ready, null, { timeout: 30000 })
await page.waitForTimeout(800)
const host = page.locator('#engine-host')
const hogX = () => page.evaluate(() => document.querySelector('.pp-hog').getBoundingClientRect().x)
const results = {}
// 1 clicks + direct floor change
await host.locator('[data-testid=apply]').click()
results.click = (await page.evaluate(() => spike.log())).some(l => l.startsWith('applied:'))
results.floorVar = await page.evaluate(() => document.querySelector('.pp-floor').style.getPropertyValue('--pp-img-wood'))
// 2 tooltip inside shadow
await page.mouse.move(0, 0); await host.locator('[data-testid=apply]').hover(); await page.waitForTimeout(600)
results.tooltip = await page.evaluate(() => { const t = document.querySelector('#engine-host').shadowRoot.querySelector('.tip'); if (!t) return null; const r = t.getBoundingClientRect(), cs = getComputedStyle(t); return { inShadow: true, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), bg: cs.backgroundColor, font: cs.fontFamily } })
await page.screenshot({ path: new URL('./tooltip.png', import.meta.url).pathname })
// 3 select inside shadow
await page.mouse.move(700, 450); await page.waitForTimeout(300); await host.locator('[data-testid=select]').click(); await page.waitForTimeout(300)
results.selectOpen = await page.evaluate(() => { const m = document.querySelector('#engine-host').shadowRoot.querySelector('.menu'); if (!m) return null; const r = m.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } })
await page.screenshot({ path: new URL('./select.png', import.meta.url).pathname })
await host.getByRole('option').nth(2).click(); await page.waitForTimeout(200)
results.selectPicked = (await page.evaluate(() => spike.log())).at(-1)
// 4 slider
const thumb = host.locator('.thumb'); const tb = await thumb.boundingBox()
await page.mouse.move(tb.x + 6, tb.y + 6); await page.mouse.down(); await page.mouse.move(tb.x - 60, tb.y + 6, { steps: 5 }); await page.mouse.up()
results.slider = (await page.evaluate(() => spike.log())).at(-1)
// 5 style isolation
results.isolation = await page.evaluate(() => ({ gameBodyFont: getComputedStyle(document.body).fontFamily, editorBtnHeight: getComputedStyle(document.querySelector('#engine-host').shadowRoot.querySelector('.button')).height, gameHasEditorButtonRule: [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.selectorText === '.button') } catch { return false } }) }))
// 6 typing in search must not move hog
const x0 = await hogX()
await host.locator('[data-testid=search]').click(); await page.keyboard.down('d'); await page.waitForTimeout(500); await page.keyboard.up('d'); await page.keyboard.type('dddd')
results.typingMovedHog = Math.abs((await hogX()) - x0) > 1
results.searchValue = await host.locator('[data-testid=search]').inputValue()
// 7 edit mode: focus game, keys blocked
await page.locator('.pp-viewport').focus(); const x1 = await hogX()
await page.keyboard.down('d'); await page.waitForTimeout(500); await page.keyboard.up('d')
results.editModeMovedHog = Math.abs((await hogX()) - x1) > 1
// 8 backtick -> play, keys reach game
await page.keyboard.press('`'); results.modeAfterBacktick = await page.evaluate(() => spike.mode())
const x2 = await hogX(); await page.keyboard.down('d'); await page.waitForTimeout(500); await page.keyboard.up('d')
results.playModeMovedHog = Math.abs((await hogX()) - x2) > 1
await page.keyboard.press('`'); results.modeBack = await page.evaluate(() => spike.mode())
results.errors = errors
console.log(JSON.stringify(results, null, 1))
await browser.close()
