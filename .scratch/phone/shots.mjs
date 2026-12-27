// Screenshots of mockup.html. node shots.mjs [name filter]
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('/Users/msv/codeforfun/prehog/package.json')('playwright-core')
const here = new URL('.', import.meta.url)
const out = new URL('shots/', here).pathname
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const wanted = process.argv[2]

const list = [
  ['street-1440', 1440, 900, 'at=1205'],
  ['message', 1440, 900, 'at=2400', 'message'],
  ['message-open', 1440, 900, 'at=1205&app=browser:1', 'message'],
  ['camera-on', 1440, 900, 'at=1205&app=call', 'cam'],
  ['narrow-390-message', 390, 844, 'at=1205', 'message'],
  ['home', 1440, 900, 'at=2076&app=home'],
  ['model-hog', 1440, 900, 'at=2076&app=home&model=hog&skin=dyno'],
  ['model-post', 1440, 900, 'at=2076&app=home&model=post&skin=robohog'],
  ['model-hawk', 1440, 900, 'at=2076&app=home&model=hawk&skin=spidey'],
  ['chats', 1440, 900, 'at=1205&app=chats'],
  ['chat', 1440, 900, 'at=1205&app=chat:quill'],
  ['call', 1440, 900, 'at=1205&app=call'],
  ['browser', 1440, 900, 'at=1205&app=browser:1'],
  ['article', 1440, 900, 'at=1205&app=browser:1:0'],
  ['map', 1440, 900, 'at=1205&app=map'],
  ['ping', 1440, 900, 'at=1205&app=ping'],
  ['guest', 1440, 900, 'at=1205&app=home&guest&skin=ghost'],
  ['home-1024', 1024, 768, 'at=2076&app=home'],
  ['narrow-600', 600, 900, 'at=1205'],
  ['narrow-600-home', 600, 900, 'at=1205&app=home'],
  ['narrow-390', 390, 844, 'at=1205'],
  ['narrow-390-home', 390, 844, 'at=1205&app=home'],
  ['narrow-390-hawk', 390, 844, 'at=1205&app=chat:quill&model=hawk'],
  ['narrow-390-call', 390, 844, 'at=1205&app=call'],
  ['side-844', 844, 390, 'at=1205&app=home'],
  ['side-844-call', 844, 390, 'at=1205&app=call'],
]
async function shoot([name, width, height, query, act]) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => console.log(name, 'ERROR', e.message))
  page.on('console', (m) => m.type() === 'error' && console.log(name, m.text()))
  await page.goto(`${new URL('mockup.html', here)}?bare&${query}`)
  await page.waitForTimeout(1200)
  if (act) await page.frames()[1].evaluate((act) => act === 'cam' ? document.querySelector('[data-act=cam]').click() : mock[act](), act)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${out}${name}.png` })
  await page.close()
}
// Five at a time.
const queue = list.filter(([name]) => !wanted || name.includes(wanted))
await Promise.all(Array.from({ length: 5 }, async () => { while (queue.length) await shoot(queue.shift()) }))
await browser.close()
