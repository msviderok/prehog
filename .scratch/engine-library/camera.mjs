import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const fixture = process.env.PREHOG_ENGINE_CHECKDIR ?? readFileSync('/tmp/prehog-engine-checkdir', 'utf8').trim()
const { chromium } = createRequire(join(fixture, 'package.json'))('playwright-core')
const refs = readFileSync(join(fixture, 'refs.json'), 'utf8')
import { clampDockWidth } from '../../engine-bridge/dock.ts'
import { gridHeight, swatchLayout, visibleItems } from '../../engine/src/library-geometry.ts'

const origin = 'http://localhost:3000'
const toggleModule = '/src/components/game-ui/EngineToggle.tsx'
const source = await (await fetch(origin + toggleModule)).text()
const sessionPath = source.match(/"([^"]*engine-bridge\/session.ts[^"]*)"/)?.[1]
assert.ok(sessionPath, 'Port 3000 must serve the shared Prehog checkout')
const browser = await chromium.launch({ channel: 'chrome' })

async function installHall(page) {
  // The synthetic document lacks Chrome's network metadata for Vite's LAN check.
  // Serve the HMR handshake locally; the game and sidebar modules still use port 3000.
  await page.routeWebSocket(/^ws:\/\/localhost:3000\/\?token=/, socket => {
    socket.send(JSON.stringify({ type: 'connected' }))
  })
  await page.route(origin + '/personal*', route => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>body{margin:0;--ph-mustard-yellow:yellow}</style>
      <div id="test"></div><div data-game-frame class="contents"><main class="w-screen h-screen">
      <div class="pp-root"><div tabindex="0" class="pp-viewport"><div class="pp-world"></div></div></div>
      </main></div><script type="module">
      import '/src/styles/index.css'
      import {EngineToggle} from '${toggleModule}'
      import {render} from '${source.split('from "').find(part=>part.includes('solid-js_web.js')).split('"')[0]}'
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
      </script>`,
  }))
}

try{
const page=await browser.newPage()
page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,140))}); page.on('requestfailed',r=>console.log(r.url().slice(0,120)))
await installHall(page)
await page.goto(origin+'/personal?parity=1#hall')
await page.waitForFunction(()=>window.__personal,null,{timeout:20000})
for(let state of ['normal','docked','hidden','restored']){
if(state==='docked')await page.getByRole('button',{name:'Engine',exact:true}).click()
if(state==='hidden'||state==='restored') await page.evaluate(h=>document.querySelector('.pp-root').style.display=h?'none':'',state==='hidden')
await page.waitForTimeout(350)
const before=await page.evaluate(()=>__personal.cam.x);assert(Number.isFinite(before))
if(state!=='hidden'){
await page.evaluate(()=>__personal.P.x=__personal.P.x<1200?1700:850)
await page.waitForTimeout(450)
assert(Math.abs(await page.evaluate(()=>__personal.cam.x)-before)>100);console.log(state,'passed')
}}
}finally{await browser.close()}
