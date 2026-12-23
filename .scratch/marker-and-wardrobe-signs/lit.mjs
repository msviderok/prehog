// Really standing on the markers: every variant lit, both walls, plus the locked marker, desktop and phone.
import { launch, open, out } from './harness.mjs'
const ids = ['blade', 'arrow', 'tag', 'banner', 'lightbox']
const b = await launch()
const phone = { width: 390, height: 844, touch: true, dpr: 2 }
export async function stepOn(p, id) {
  for (let i = 0; i < 30; i++) {
    if (await p.evaluate((id) => document.querySelector(`.marker[data-layout-id="encounter-${id}"]`)?.dataset.collided === '1', id)) return true
    await p.keyboard.down('ArrowDown'); await p.waitForTimeout(35); await p.keyboard.up('ArrowDown'); await p.waitForTimeout(60)
  }
  return false
}
const run = async (tag, x, enc, size) => {
  const p = await open(b, { x, ...size })
  const on = await stepOn(p, enc)
  if (enc.startsWith('wardrobe')) for (const [i, id] of ids.entries()) {
    await p.locator('.sign-switcher button').nth(i).click()
    await p.waitForTimeout(1500)
    await p.screenshot({ path: out(`shots/lit-${tag}-${id}.png`) })
  } else { await p.waitForTimeout(1300); await p.screenshot({ path: out(`shots/lit-${tag}.png`) }) }
  console.log(tag, 'collided', on, p.errors); await p.close()
}
await Promise.all([run('d-w1', 29.5, 'wardrobe', {}), run('d-w2', 60, 'wardrobe2', {}), run('d-exp', 15.9, 'experience', {})])
await Promise.all([run('m-w1', 29.5, 'wardrobe', phone), run('m-exp', 15.9, 'experience', phone), run('m-pet', 38, 'pet', phone)])
await b.close()
