// Takes the street from the running game, signs off and signs on, without Hawg, the player and the HUD.
import { launch, open } from '../../scripts/game.mjs'
const out = process.argv[2]
const b = await launch()
const p = await open(b, { size: { width: 9785, height: 1080 } })
await p.addStyleTag({ content: `.hog-corner,.qtb-wrap,[data-encounter-ui],.marker,.player,.tour-beacon,.limelight,.limelight-shade,.asset-outline,.valance,.tip,[data-layout-id="experience"]{display:none!important}.asset,.asset *{filter:none!important}*{animation-play-state:paused!important;transition:none!important}` })
await p.evaluate(() => document.querySelectorAll('[data-limelight]').forEach((e) => e.removeAttribute('data-limelight')))
await p.waitForTimeout(500)
await p.screenshot({ path: out + '/off.png' })
await p.evaluate(() => document.querySelectorAll('[data-marquee],.experience-door,[class*=wardrobe-sign]').forEach((e) => e.classList.add('lit')))
await p.waitForTimeout(400)
await p.screenshot({ path: out + '/on.png' })
await b.close()
