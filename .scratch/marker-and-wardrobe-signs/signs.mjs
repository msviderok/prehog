// node signs.mjs [desktop|mobile] : all variants × both words × both walls
import { launch, open, out } from './harness.mjs'
import { mkdirSync } from 'node:fs'
mkdirSync(out('shots'), { recursive: true })
const mobile = process.argv[2] === 'mobile'
const size = mobile ? { width: 390, height: 844, touch: true, dpr: 2 } : {}
const ids = ['blade', 'arrow', 'tag', 'banner', 'lightbox']
const b = await launch()
await Promise.all([[mobile ? 31.5 : 31, 'w1'], [mobile ? 61 : 61, 'w2']].map(async ([x, side]) => {
  const p = await open(b, { x, ...size })
  for (const [i, id] of ids.entries()) {
    await p.locator('.sign-switcher button').nth(i).click()
    for (const word of ['Wardrobe', 'Closet']) {
      if (word === 'Closet') await p.locator('.sign-switcher .word').click()
      await p.mouse.move(5, 5)
      await p.waitForTimeout(900)
      await p.screenshot({ path: out(`shots/${mobile ? 'm' : 'd'}-${id}-${side}-${word}.png`) })
    }
    await p.locator('.sign-switcher .word').click()
  }
  console.log(side, await p.evaluate(() => { const r = document.querySelectorAll('[data-tall] > svg'); return [...r].map(e => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(',') }) }), p.errors)
}))
await b.close()
