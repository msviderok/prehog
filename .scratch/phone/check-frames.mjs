// The phones made from pictures: open, in the corner, on a tall screen and on one that lies on its side. About 40 s.
import { checks, launch, open, shot } from './harness.mjs'
const { ok, run } = checks()
const browser = await launch()
const IDS = ['brick', 'planet', 'homebody', 'island', 'pinhole', 'notch']
const sizes = { desk: [1440, 900], tall: [390, 844], side: [844, 390], tablet: [820, 1180] }
const parts = Object.entries(sizes).flatMap(([size, [width, height]]) => IDS.map((id, n) => ({ size, id, n, width, height })))
const wanted = process.argv.slice(2)
process.argv.length = 2
let next = 0
const worker = async () => {
  for (let part; (part = parts[next++]); ) {
    const { size, id, n, width, height } = part
    if (wanted.length && !wanted.includes(size) && !wanted.includes(id)) continue
    const page = await open(browser, { width, height, scene: 'tour', guest: true, touch: size !== 'desk', phone: n + 4 })
    if (size === 'desk') await page.screenshot({ path: shot(`frame-corner-${id}`), clip: { x: 1290, y: 780, width: 150, height: 120 } })
    await page.key('p', 700)
    await page.screenshot({ path: shot(`frame-${size}-${id}`), ...(size === 'desk' && { clip: { x: 900, y: 0, width: 540, height: 900 } }) })
    const seen = await page.evaluate(() => [document.querySelector('.hog-phone').dataset.look, ...['.chin [data-key="chin-home"]', '.chin [data-key="chin-back"]', '.home button'].map((s) => { const e = document.querySelector('.hog-phone ' + s), r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) })])
    ok(`${size} ${id}: the right phone, and every button can be hit`, seen[0] === id && seen.slice(1).every(Boolean), seen)
    ok(`${size} ${id}: no errors`, !page.errors.length, page.errors.slice(0, 3))
    await page.close()
  }
}
await run(browser, Object.fromEntries([1, 2, 3, 4, 5].map((i) => [i, worker])))
