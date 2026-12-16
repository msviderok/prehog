import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const fixture = readFileSync('/tmp/prehog-engine-checkdir', 'utf8').trim()
const { chromium } = createRequire(join(fixture, 'package.json'))('playwright-core')
const refs = readFileSync(join(fixture, 'refs.json'), 'utf8')
const origin = 'http://localhost:3000'
const toggleModule = '/src/components/game-ui/EngineToggle.tsx'
const source = await (await fetch(origin + toggleModule)).text()
const sessionPath = source.match(/"([^"]*engine-bridge\/session.ts[^"]*)"/)?.[1]
const browser = await chromium.launch({ channel: 'chrome' })
const out = new URL('.', import.meta.url).pathname
async function installHall(page) {
  await page.routeWebSocket(/^ws:\/\/localhost:3000\/\?token=/, s => s.send(JSON.stringify({ type: 'connected' })))
  await page.route(origin + '/personal*', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>body{margin:0;--ph-mustard-yellow:yellow}</style>
      <div id="test"></div><div data-game-frame class="contents"><main class="w-screen h-screen">
      <div class="pp-root"><div tabindex="0" class="pp-viewport"><div class="pp-world"></div></div></div>
      </main></div><script type="module">
      import '/src/styles/index.css'
      import {EngineToggle} from '${toggleModule}'
      import {render} from '/@id/solid-js/web'
      import {createHallEngine} from '/src/routes/_authed/personal/-hall/engine.ts'
      import '/src/routes/_authed/personal/-hall/personal.css'
      import {assets} from '/src/routeAssets.gen.ts'
      import {registerHall} from '${sessionPath}'
      const refs = Object.fromEntries(Object.entries(${refs}).map(([key, tag]) => [key, document.createElement(tag)]))
      Object.assign(refs, {root:document.querySelector('.pp-root'),vp:document.querySelector('.pp-viewport'),world:document.querySelector('.pp-world')})
      window.hall = createHallEngine(refs, {onExit(){}})
      window.gameNode = refs.world
      const textures = Object.values(assets['/_authed/tour/']).filter(asset => /^(Wood|Brick|Dirt|Plaster|Stone|Tile)_.*(128x128|256x256).png$/.test(asset.name))
      window.unregisterHall = registerHall(refs.vp, document.querySelector('.pp-floor'), textures)
      render(EngineToggle, document.getElementById('test'))
      </script>` }))
}
const tag = process.argv[2] ?? 'before'
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await installHall(page)
  await page.goto(origin + '/personal')
  await page.getByRole('button', { name: 'Engine', exact: true }).click()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${out}${tag}-${w}-open.png` })
  const dock = page.frameLocator('.engine-sidebar')
  try { await dock.getByRole('button', { name: 'Asset library', exact: true }).click(); await page.waitForTimeout(1500); await page.screenshot({ path: `${out}${tag}-${w}-library.png` }) } catch (e) { errors.push('lib:' + e.message.split('\n')[0]) }
  try { await dock.getByRole('button', { name: /Publishing/ }).click({ timeout: 3000 }); await page.waitForTimeout(800); await page.screenshot({ path: `${out}${tag}-${w}-publish.png` }); await dock.getByRole('button', { name: /Back/ }).click({ timeout: 3000 }) } catch (e) { errors.push('pub:' + e.message.split('\n')[0]) }
  try { await dock.getByRole('button', { name: /Components/ }).click({ timeout: 3000 }); await page.waitForTimeout(800); await page.screenshot({ path: `${out}${tag}-${w}-components.png` }) } catch (e) { errors.push('comp:' + e.message.split('\n')[0]) }
  console.log(w, errors)
  await page.close()
}
await browser.close()
