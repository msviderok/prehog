// The sheet still moves up with the keyboard of a phone, and still goes full screen.
import assert from 'node:assert/strict'
import { launch, open } from '../handheld-and-tablet/harness.mjs'
import { out } from './shots.mjs'
const b = await launch()
await Promise.all([[390, 844], [768, 1024]].map(async ([width, height]) => {
  const p = await open(b, { width, height, touch: true }), r = () => p.locator('.open-window').boundingBox()
  await p.locator('.deck-controls .ink-button').first().tap(); await p.waitForTimeout(400); await p.locator('.person', { hasText: 'Marta' }).first().tap(); await p.waitForTimeout(600)
  const s0 = await p.locator('[data-viewport]').boundingBox(); await p.locator('textarea').tap()
  const kb = async (h) => { await p.evaluate((h) => { Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => h }); visualViewport.dispatchEvent(new Event('resize')) }, h); await p.waitForTimeout(300) }
  await kb(Math.round(height * 0.6)); const s = await r(); assert.ok(s.y >= 0 && s.y + s.height <= height * 0.6 + 1 && s.height >= 200, JSON.stringify(s)); assert.deepEqual(await p.locator('[data-viewport]').boundingBox(), s0); await p.screenshot({ path: out(`keyboard-${width}x${height}.png`) }); await kb(height)
  await p.getByRole('button', { name: 'Full screen' }).tap(); await p.waitForTimeout(500); assert.deepEqual(Object.values(await r()), [0, 0, width, height]); await p.getByRole('button', { name: 'Back to split screen' }).tap(); await p.waitForTimeout(400)
  await p.getByRole('button', { name: 'Close' }).tap(); await p.waitForTimeout(400); assert.ok(await p.locator('.console').isVisible()); console.log('OK keyboard', width, p.errors.slice(0, 2))
}))
await b.close()
