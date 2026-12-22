import assert from 'node:assert/strict'
import { launch, open, out } from './harness.mjs'
const b = await launch(), p = await open(b, { width: 1440, height: 900 }), w = (ms = 400) => p.waitForTimeout(ms), sign = p.locator('.window-sign', { hasText: 'Chats' }), list = () => p.locator('.chrome-panel:popover-open').count()
assert.equal(await p.locator('.comms-style-switcher').count(), 0); assert.equal(await p.locator('.chrome-panel').getAttribute('popover'), 'auto')
await sign.click(); await w(); assert.equal(await list(), 1); await p.mouse.click(1200, 120); await w(); assert.equal(await list(), 0, 'outside')
await sign.click(); await w(); await p.keyboard.press('Escape'); await w(); assert.equal(await list(), 0, 'Escape')
await sign.click(); await w(); await sign.click(); await w(); assert.equal(await list(), 0, 'the button again')
await sign.click(); await w(); await p.locator('.person', { hasText: 'Marta' }).first().click(); await w(); assert.equal(await list(), 0, 'pick')
await p.getByRole('button', { name: /^Call / }).click(); await w(); await p.evaluate(() => __mock.set((s) => ({ activeCall: { ...s.activeCall, status: 'in-progress', startedAt: Date.now() - 83000, myAudio: true, theirAudio: true } }))); await w(1100)
await p.keyboard.press('m'); await w(); assert.equal(await p.locator('.minimap .street-map').count(), 1); await sign.click(); await w(); await p.screenshot({ path: out('desktop-1440x900-list-chat-call-map.png') }); console.log('OK desktop', p.errors); await b.close()
