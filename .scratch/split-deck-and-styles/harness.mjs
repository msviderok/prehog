import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('/Users/msv/codeforfun/prehog/package.json')('playwright-core')
const origin = 'http://localhost:3000'
const here = new URL('.', import.meta.url)
const MOCK = '/__mock-convex.js'

export async function launch() {
  return chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
}

/** The real street at /main, as a guest, with the signed-in chat and call components running on `mock-convex.js`. */
export async function open(browser, { width, height, touch = false, dpr = 1, reducedMotion = 'no-preference', framing, comms, guest = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: dpr, reducedMotion, permissions: ['microphone', 'camera'] })
  await context.addInitScript(([f, comms]) => {
    localStorage.setItem('prehog:guest', '1')
    localStorage.setItem('prehog.touchHintSeen', '1')
    if (comms && !localStorage.getItem('prehog:comms-style')) localStorage.setItem('prehog:comms-style', comms)
    if (f) localStorage.setItem('prehog:framing', f)
  }, [framing, comms])
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()))
  let solid
  if (guest) {
    await page.goto(origin + '/main', { waitUntil: 'domcontentloaded' })
    await page.locator('.window-sign, .deck-controls .ink-button').first().waitFor({ timeout: 20_000 })
    await page.waitForTimeout(4500)
    return page
  }
  await page.route((url) => url.origin === origin && /^\/src\/components\/game-ui\/(rtc-panel\/.*|Chat[A-Z]\w*|ChatsButton|FloatingPanel|User\w*|ShopWindow)\.tsx?$/.test(url.pathname), async (route) => {
    const response = await route.fetch()
    let code = await response.text()
    solid ??= code.match(/"([^"]*deps\/solid-js\.js[^"]*)"/)?.[1]
    code = code
      .replace(/"[^"]*node_modules\/convex-solidjs[^"]*"/g, `"${MOCK}"`)
      .replace(/"\/src\/routes\/-components\/ConvexClerkProvider\.tsx[^"]*"/g, `"${MOCK}"`)
      .replace(/guest\.playing\(\)/g, 'false')
      .replace(/useUser\(\)/g, "({ user: () => ({ fullName: 'Ada Lovelace' }) })")
    if (/ChatsButton/.test(route.request().url())) code = code.replace(/= useGlobalState\(\)/, '= ({ ...useGlobalState(), otherPlayersIds: window.__mock.onlineIds })')
    await route.fulfill({ response, body: code })
  })
  // `useStableQuery` serves the game too, so the open windows get their own copy of it.
  await page.route((url) => url.pathname === '/src/lib/useStableQuery.ts', async (route) => {
    const response = await route.fetch()
    const code = await response.text()
    if (route.request().url().includes('mock')) return route.fulfill({ response, body: code.replace(/"[^"]*node_modules\/convex-solidjs[^"]*"/g, `"${MOCK}"`) })
    return route.fulfill({ response, body: code })
  })
  await page.route((url) => url.pathname === '/src/components/game-ui/GameUI.tsx', async (route) => {
    const response = await route.fetch()
    let code = await response.text()
    code = code
      .replace(/"[^"]*node_modules\/convex-solidjs[^"]*"/g, `"${MOCK}"`)
      .replace(/"\/src\/lib\/useStableQuery\.ts[^"]*"/g, '"/src/lib/useStableQuery.ts?mock"')
      .replace(/guest\.playing\(\)/g, 'false')
    await route.fulfill({ response, body: code })
  })
  await page.route('**' + MOCK, async (route) => {
    solid ??= (await (await fetch(origin + '/src/lib/guest.ts')).text()).match(/"([^"]*deps\/solid-js\.js[^"]*)"/)?.[1]
    await route.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('mock-convex.js', here), 'utf8').replace('__SOLID__', solid) })
  })
  await page.goto(origin + '/main', { waitUntil: 'domcontentloaded' })
  await page.locator('.window-sign, .deck-controls .ink-button').first().waitFor({ timeout: 15_000 }).catch(async (e) => { console.log(page.url(), page.errors.slice(0, 8)); await page.screenshot({ path: '/private/tmp/claude-501/-Users-msv-codeforfun-prehog/c9116d2f-7877-4bdc-adcd-e679f93ae70a/scratchpad/fail.png' }); throw e })
  await page.waitForFunction(() => window.__mock)
  await page.waitForTimeout(4500)
  page.mock = (patch) => page.evaluate((p) => window.__mock.set(p), patch)
  return page
}
export const out = (name) => new URL(`verification/${name}`, here).pathname
