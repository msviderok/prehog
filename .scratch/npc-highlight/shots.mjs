// node shots.mjs <size> <ids|all> : one picture per place and size
import { launch, open, out } from './harness.mjs'
export const sizes = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844, touch: true, dpr: 2 }, short: { width: 375, height: 640, touch: true, dpr: 2 }, tablet: { width: 768, height: 1024, touch: true }, side: { width: 844, height: 390, touch: true, dpr: 2 } }
export const places = { intro: 6, experience: 19.17, wardrobe: 29.6, pet: 38.63, application: 49.17, wardrobe2: 58.68, drawboard: 72.09, personal: 80.75, temp1: 82.2, temp2: 87.08, 'last-door': 95 }
const [, , size = 'desktop', which = 'all'] = process.argv
const ids = which === 'all' ? Object.keys(places) : which.split(',')
const b = await launch()
const visit = async (id) => {
  const p = await open(b, { ...sizes[size], x: places[id] })
  const on = () => p.evaluate((id) => document.querySelector(`.marker[data-layout-id="encounter-${id}"]`).dataset.collided === '1', id)
  for (const key of ['ArrowDown', 'ArrowUp']) for (let i = 0; i < 26 && !(await on()); i++) { await p.keyboard.down(key); await p.waitForTimeout(35); await p.keyboard.up(key); await p.waitForTimeout(50) }
  if (!(await on())) console.log(id, 'NOT REACHED')
  await p.waitForTimeout(id === 'intro' ? 3600 : 2800)
  await p.screenshot({ path: out(`shots/${size}-${id}.png`) })
  if (p.errors.length) console.log(id, p.errors.slice(0, 3))
  await p.context().close()
}
// Four at a time, so the computer stays usable.
const queue = [...ids]
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await visit(queue.shift()) }))
await b.close()
