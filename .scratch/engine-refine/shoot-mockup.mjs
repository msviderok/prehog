import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const fixture = readFileSync('/tmp/prehog-engine-checkdir', 'utf8').trim()
const { chromium } = createRequire(join(fixture, 'package.json'))('playwright-core')
const d = new URL('.', import.meta.url).pathname
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1500, height: 1000 } })
const errs = []; p.on('pageerror', e => errs.push(e.message))
await p.goto('file://' + d + 'mockup.html')
for (const v of (process.argv[2] ?? 'a,b').split(',')) for (const w of ['1440', '390']) for (const s of ['idle', 'empty', 'library', 'publish', 'components']) {
  for (const [n, val] of [['variant', v], ['w', w], ['state', s]]) await p.check(`input[name=${n}][value="${val}"]`)
  await p.locator('#screen').screenshot({ path: `${d}m-${v}-${w}-${s}.png` })
}
console.log(errs); await b.close()
