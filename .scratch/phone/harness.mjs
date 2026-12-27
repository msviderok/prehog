import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('/Users/msv/codeforfun/prehog/package.json')('playwright-core')
export const origin = 'http://localhost:3000'
const here = new URL('.', import.meta.url)
const MOCK = '/__mock-convex.js'
export const shot = (name) => new URL(`verification/${name}.png`, here).pathname

export const launch = () =>
  chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })

/**
 * The real street, with a guest walking on it, while everything on the phone runs as somebody with an account on
 * `mock-convex.js`. `scene: 'tour'` lets the guest in. Nothing here reaches the server.
 */
export async function open(browser, { width, height, touch = false, reducedMotion = 'no-preference', scene = 'main', guest = false, scanned = [], look, x, phone = 0, engine = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion, permissions: ['microphone', 'camera'] })
  await context.addInitScript(([scanned, look]) => {
    if (look) localStorage.setItem('prehog:guest-look', JSON.stringify(look))
    if (scanned.length) localStorage.setItem('prehog:scanned-stages', JSON.stringify(scanned))
    localStorage.setItem('prehog:guest', '1')
    localStorage.setItem('prehog.touchHintSeen', '1')
  }, [scanned, look])
  // Others edit the same checkout. Their hot updates must not reload a page in the middle of a check.
  await context.routeWebSocket(/localhost:3000/, () => {})
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()))
  if (scene !== 'main' || x !== undefined || phone || engine) {
    // Guests only get the street. For a check they start in the other scene instead.
    for (const file of ['/src/routes/_authed/route.tsx', '/src/routes/_authed/-components/GlobalStateProvider.tsx'])
      await page.route((url) => url.origin === origin && url.pathname === file, async (route) => {
        const response = await route.fetch()
        await route.fulfill({ response, body: (await response.text()).replace(/!!!guest\.playing\(\)/g, (all) => (engine ? 'true' : all)).replace(/phone: 0\b/g, `phone: ${phone}`).replace(/(["'])main\1/g, `"${scene}"`).replace(/(["'])\/main\1/g, `"/${scene}"`).replace(/x: null, y: null/g, `x: ${x ?? null}, y: null`).replace(/x: null,\s*y: null/g, `x: ${x ?? null}, y: null`) })
      })
  }
  if (!guest) {
    let solid
    const game = /^\/src\/components\/game-ui\/(rtc-panel\/.*|phone\/.*|Chat\w*|Composer|GameUI|useCallWith|FloatingPanel|User\w*)\.tsx?$/
    await page.route((url) => url.origin === origin && game.test(url.pathname) && !url.pathname.endsWith('/phone.ts'), async (route) => {
      const response = await route.fetch()
      let code = await response.text()
      solid ??= code.match(/"([^"]*deps\/solid-js\.js[^"]*)"/)?.[1]
      code = code
        .replace(/"[^"]*node_modules\/convex-solidjs[^"]*"/g, `"${MOCK}"`)
        .replace(/"\/src\/routes\/-components\/ConvexClerkProvider\.tsx[^"]*"/g, `"${MOCK}"`)
        .replace(/"\/src\/lib\/useStableQuery\.ts[^"]*"/g, '"/src/lib/useStableQuery.ts?mock"')
        .replace(/guest\.playing\(\)/g, 'false')
      await route.fulfill({ response, body: code })
    })
    // The game itself uses this too, so the phone gets its own copy.
    await page.route((url) => url.pathname === '/src/lib/useStableQuery.ts' && url.searchParams.has('mock'), async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, body: (await response.text()).replace(/"[^"]*node_modules\/convex-solidjs[^"]*"/g, `"${MOCK}"`) })
    })
    await page.route('**' + MOCK, async (route) => {
      solid ??= (await (await fetch(origin + '/src/lib/guest.ts')).text()).match(/"([^"]*deps\/solid-js\.js[^"]*)"/)?.[1]
      await route.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('mock-convex.js', here), 'utf8').replace('__SOLID__', solid) })
    })
  }
  await page.goto(`${origin}/${scene}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector(".hog-phone") && document.querySelector('[data-me]'), undefined, { timeout: 20_000 })
  await page.waitForTimeout(4500)
  page.key = async (key, wait = 120) => (await page.keyboard.press(key), page.waitForTimeout(wait))
  page.at = () => page.evaluate(() => document.activeElement?.dataset?.key ?? document.activeElement?.tagName)
  page.out = () => page.evaluate(() => document.querySelector('.hog-phone').hasAttribute('data-out'))
  page.mock = (patch) => page.evaluate((p) => window.__mock.set(p), patch)
  page.say = (chatId, userId, body) => page.evaluate(([chatId, userId, body]) => window.__mock.set((s) => ({ messages: [...s.messages, { _id: `in-${Math.random()}`, chatId, userId, body, type: 'dm', _creationTime: Date.now() }] })), [chatId, userId, body])
  return page
}

export function checks() {
  let failed = 0
  return {
    ok(what, value, note = '') {
      if (!value) failed++
      console.log(`${value ? 'ok  ' : 'FAIL'} ${what}${value ? '' : ' ' + JSON.stringify(note)}`)
    },
    async run(browser, parts) {
      const which = process.argv.slice(2)
      await Promise.all(Object.entries(parts).filter(([n]) => !which.length || which.includes(n)).map(([name, part]) => part().catch((e) => { failed++; console.log('FAIL', name, e.message.split('\n').slice(0, 5).join(' | ')) })))
      await browser.close()
      console.log(failed ? `${failed} failed` : 'all good')
      process.exit(failed ? 1 : 0)
    },
  }
}
