import { createRequire } from 'node:module'
const { chromium } = createRequire('/Users/msv/codeforfun/prehog/package.json')('playwright-core')
export const launch = () => chromium.launch({ channel: 'chrome' })
export async function open(browser, { width = 1440, height = 900, touch = false, dpr = 1, reducedMotion = 'no-preference', storage = {}, session = {}, x } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: dpr, reducedMotion })
  await context.addInitScript(([s, ss]) => {
    localStorage.setItem('prehog:guest', '1')
    localStorage.setItem('prehog.touchHintSeen', '1')
    for (const k in s) localStorage.setItem(k, s[k])
    for (const k in ss) if (sessionStorage.getItem(k) === null) sessionStorage.setItem(k, ss[k])
  }, [storage, session])
  const page = await context.newPage()
  // Test only: start the player at x instead of walking there.
  if (x != null)
    await page.route(/GlobalStateProvider\.tsx/, async (route) => {
      const response = await route.fetch()
      const body = (await response.text()).replaceAll('lastKnownX ?? spawn.x', String(x)).replaceAll('data.x ?? spawn.x', String(x))
      await route.fulfill({ response, body })
    })
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()))
  await page.goto('http://localhost:3000/main', { waitUntil: 'domcontentloaded' })
  await page.locator('[data-marquee]').first().waitFor({ state: 'attached', timeout: 9000 }).catch((e) => { console.log(page.url(), page.errors.slice(0, 5)); throw e })
  await page.waitForTimeout(3500)
  return page
}
export const out = (name) => new URL(`verification/${name}`, import.meta.url).pathname
