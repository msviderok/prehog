// Opens mockup.html the ways it can be opened. The sandboxes are copied from T3 Code.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('/Users/msv/codeforfun/prehog/package.json')
export const { chromium } = require('playwright-core')
const { PNG } = require('pngjs')
const file = new URL('mockup.html', import.meta.url)
const html = readFileSync(file, 'utf8')
const attribute = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
const FULL = 'style="position:fixed;inset:0;width:100%;height:100%;border:0"'
const SANDBOX = 'allow-scripts allow-forms allow-popups allow-downloads'
const SCROLL = `<script>addEventListener('scroll', () => parent.postMessage({ jsonrpc: '2.0', method: 't3/notifications/file-preview-scroll', params: { x: scrollX, y: scrollY } }, '*'))</script>`
const STRICT = `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; worker-src 'none'; form-action 'none'; base-uri 'none'`

/** viewer: 'file' (double click), 't3' (the files panel), 'inline' (a preview from text, no forms either) */
export async function open(browser, query = '', { viewer = 'file', width = 1440, height = 900, ...options } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, ...options })
  page.setDefaultTimeout(6000)
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  // A sandboxed page may not take the focus before the first click. Chrome says so in the console, and nothing breaks.
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('focus-without-user-activation') && page.errors.push(m.text()))
  if (viewer === 'file') await page.goto(`${file}?${query}`)
  else {
    await page.route('http://*.test/**', (route) => {
      if (route.request().url().includes('files.test')) return route.fulfill({ body: html + SCROLL, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `sandbox ${SANDBOX}`, 'cache-control': 'private, no-cache', 'x-content-type-options': 'nosniff' } })
      const strict = () => `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${STRICT}"><body style="margin:0"><iframe sandbox="allow-scripts" srcdoc="${attribute(html)}" ${FULL}></iframe>`
      const inside = viewer === 't3' ? `<iframe sandbox="${SANDBOX}" src="http://files.test/mockup.html?${query}" ${FULL}></iframe>` : `<iframe sandbox="allow-scripts" srcdoc="${attribute(strict())}" ${FULL}></iframe>`
      return route.fulfill({ contentType: 'text/html', body: `<!doctype html><body>${inside}</body>` })
    })
    await page.goto('http://viewer.test/')
  }
  // The game is the innermost frame, the bar is around it.
  let game
  for (let i = 0; i < 100 && !game; i++) {
    const last = page.frames().at(-1)
    if (last !== page.mainFrame() && (await last.evaluate(() => !!window.mock && document.documentElement.hasAttribute('data-game')).catch(() => false))) game = last
    else await page.waitForTimeout(40)
  }
  if (!game) throw new Error(`the game never started (${viewer}): ${page.errors[0] ?? 'no error'}`)
  await page.waitForTimeout(300)
  return { page, game, shell: game.parentFrame() }
}

/** How much of the picture differs, in percent. */
export function changed(before, after) {
  const a = PNG.sync.read(before).data, b = PNG.sync.read(after).data
  let n = 0
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++
  return (n / (a.length / 4)) * 100
}

/** Runs the jobs, some at a time. */
export async function pool(size, jobs) {
  const queue = [...jobs]
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await queue.shift()() }))
}
