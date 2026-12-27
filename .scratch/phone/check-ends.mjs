// What is behind the phone at the right end of every scene, and nothing hangs on the street while it is out. About 15 s.
import { checks, launch, open, shot } from './harness.mjs'
const { ok, run } = checks()
const browser = await launch()
await run(browser, Object.fromEntries(['main', 'tour', 'application', 'pet', 'personal'].map((scene) => [scene, async () => {
  const page = await open(browser, { width: 1440, height: 900, scene, guest: true, x: 99 })
  await page.key('p', 1200)
  await page.screenshot({ path: shot(`app-end-${scene}`) })
  const { end, right } = await page.evaluate(() => ({ end: document.querySelector('.beyond.end').getBoundingClientRect().left, right: document.querySelector('.hog-phone').getBoundingClientRect().left }))
  ok(`${scene}: the end of the scene is on screen`, end < 1440, [end, right])
  ok(`${scene}: no errors`, !page.errors.length, page.errors.slice(0, 3))
  await page.close()
}])))
