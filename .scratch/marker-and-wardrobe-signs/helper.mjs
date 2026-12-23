// Clicking the helper's Q choice toggles the word on both signs.
import { launch, open } from './harness.mjs'
const b = await launch()
await Promise.all([[29.5, 'wardrobe'], [60, 'wardrobe2']].map(async ([x, id]) => {
  const p = await open(b, { x })
  for (let i = 0; i < 30 && !(await p.evaluate((id) => document.querySelector(`.marker[data-layout-id="encounter-${id}"]`).dataset.collided === '1', id)); i++) { await p.keyboard.down('ArrowDown'); await p.waitForTimeout(35); await p.keyboard.up('ArrowDown'); await p.waitForTimeout(60) }
  await p.waitForTimeout(900)
  const labels = () => p.evaluate(() => [...document.querySelectorAll('[data-tall] > svg')].map((e) => e.getAttribute('aria-label')).join())
  const before = await labels()
  await p.getByText(/Say it in/).filter({ visible: true }).first().click({ timeout: 4000 }).catch((e) => console.log(id, e.message.slice(0, 600)))
  await p.waitForTimeout(700)
  console.log(id, before, '->', await labels(), p.errors)
}))
await b.close()
