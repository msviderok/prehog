// The tour needs an account. For this test only, the guest is let in; nothing in the app changes.
import { launch, out } from './harness.mjs'
const b = await launch()
await Promise.all([['stage1', 20], ['stage3', 50], ['stage5', 80.8], ['door', 3.5]].map(async ([id, x]) => {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); await c.addInitScript(() => { localStorage.setItem('prehog:guest', '1') })
  const p = await c.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message.slice(0, 120)))
  await p.route(/_authed\/route\.tsx/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replaceAll('=== "main"', '!== "nowhere"').replaceAll("=== 'main'", "!== 'nowhere'") }) })
  await p.route(/GlobalStateProvider\.tsx/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replaceAll('lastKnownX ?? spawn.x', String(x)).replaceAll('data.x ?? spawn.x', String(x)).replaceAll(/scene: (["'])main\1/g, 'scene: "tour"') }) })
  await p.goto('http://localhost:3000/tour', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000)
  const on = () => p.evaluate(() => !!document.querySelector('.marker[data-collided="1"]'))
  for (const key of ['ArrowDown', 'ArrowUp']) for (let i = 0; i < 26 && !(await on()); i++) { await p.keyboard.down(key); await p.waitForTimeout(35); await p.keyboard.up(key); await p.waitForTimeout(50) }
  await p.waitForTimeout(1500); console.log(id, p.url(), await on(), errors.slice(0, 3)); await p.screenshot({ path: out(`shots/tour-${id}.png`) })
}))
await b.close()
