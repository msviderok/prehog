// Plays Hawg's walk in the running game with real keys, all paths side by side.
import { mkdirSync } from 'node:fs'
import { cases, launch, open, stand } from '../../scripts/game.mjs'
const out = process.env.OUT ?? '.scratch/shots'; mkdirSync(out, { recursive: true })
const b = await launch()
const see = (p) => p.evaluate(() => {
  const me = document.querySelector('.player[data-me]'), h = document.querySelector('[data-scene-elements] > .asset[data-layout-id="experience"]')
  const t = document.querySelector('[data-hawg-talk] .balloon')
  return { x: parseFloat(me?.style.getPropertyValue('--tx')), h: 990 + (parseFloat(h?.style.getPropertyValue('--dtx')) || 0), say: t?.querySelector('p')?.getAttribute('aria-label') ?? '',
    keys: [...(t?.querySelectorAll('button') ?? [])].map((e) => e.textContent.replace(/\s+/g, ' ')), night: !!document.querySelector('[data-limelight]'), mask: document.querySelector('.limelight')?.style.mask.split('radial').length - 1,
    rings: document.documentElement.hasAttribute('data-hawg-calls'), phone: document.documentElement.hasAttribute('data-phone-open'), path: location.pathname, other: document.querySelector('[data-encounter-ui]:not([data-hawg-talk]) .lit')?.innerText?.slice(0, 80) }
})
const start = async (name, options) => {
  const p = await open(b, { path: '/main', ...options }); let n = 0
  p.shot = (what) => p.screenshot({ path: `${out}/${name}-${String(n++).padStart(2, '0')}-${what}.jpg`, type: 'jpeg', quality: 70 })
  p.said = []
  p.until = async (test, ms = 15000) => { const end = Date.now() + ms; let s; while (Date.now() < end) { s = await see(p); if (s.say && s.say !== p.said.at(-1)) p.said.push(s.say); if (test(s)) return s; await p.waitForTimeout(50) } throw new Error('Waited for ' + test + ' ' + JSON.stringify(s) + ' said ' + JSON.stringify(p.said)) }
  if (!options?.noask) await p.until((s) => s.keys.length === 3)
  return p
}
const clean = (ok, p) => ok('no page errors', !p.errors.length, [...new Set(p.errors)].slice(0, 4))
const finale = async (ok, p, name) => {
  await p.until((s) => s.rings, 20000); await p.keyboard.up('d'); await p.keyboard.up('Shift'); await p.shot('ring')
  await p.keyboard.press('Tab'); await p.until((s) => s.phone); await p.waitForTimeout(700); await p.shot('phone')
  await p.keyboard.press('Escape'); const s = await p.until((s) => !s.night); await p.waitForTimeout(700); await p.shot('end')
  ok('daylight after the phone', !s.night); await p.until((s) => Math.abs(s.h - 990) < 1, 20000); ok('Hawg is home', true)
}
const walk = (track, run) => async (ok) => {
  const name = `${track === '1' ? 'quick' : 'full'}-${run ? 'run' : 'walk'}`, p = await start(name)
  await p.keyboard.press(track); await p.waitForTimeout(500); await p.shot('go')
  if (run) await p.keyboard.down('Shift'); await p.keyboard.down('d'); void steer(p).catch(() => {})
  let behind = 0, walking = 0, max = 0, was, last = 0, t0 = Date.now(), lit = 0, stuck
  const s = await p.until((s) => {
    const now = Date.now()
    if (was && s.x > was.x + 1) { walking++; if (s.h < s.x) behind++ }
    if (was && now - was.now > 20) max = Math.max(max, (s.h - was.h) / (now - was.now) * 1000)
    was = { ...s, now }; lit = Math.max(lit, s.mask)
    if (now - last > 1300 && !s.rings) { last = now; void p.shot(`x${Math.round(s.x)}`).catch(() => {}) }
    return s.rings
  }, 40000)
  console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + 's', { behind: `${behind}/${walking}`, max: Math.round(max), lit }, p.said)
  p.stop(); await finale(ok, p, name); clean(ok, p); await p.context().close()
}
// Steps around whatever stands in the way.
const steer = async (p) => { let was = -1, dir = 's', on = true; p.stop = () => { on = false }
  while (on) { await p.waitForTimeout(250); const { x } = await see(p).catch(() => ({})); if (!on || x === undefined) return
    if (Math.abs(x - was) < 3) { await p.keyboard.down(dir); await p.waitForTimeout(450); await p.keyboard.up(dir); dir = dir === 's' ? 'w' : 's' } was = x } }
await cases(b, {
  quickWalk: walk('1'), quickRun: walk('1', true), fullWalk: walk('2'), fullRun: walk('2', true),
  async room(ok) {
    const p = await start('room'); await p.keyboard.press('1'); await p.keyboard.down('d')
    await p.until((s) => s.say.startsWith('All the past jobs')); await p.keyboard.up('d')
    await stand(p, 'experience'); await p.waitForTimeout(900); await p.shot('door'); await p.keyboard.press('e')
    await p.until((s) => s.path === '/tour'); await p.waitForSelector('.hawg-call'); await p.waitForTimeout(400); await p.shot('call')
    for (let i = 0; i < 20; i++) { try { await stand(p, 'door'); break } catch { await p.waitForTimeout(400) } } await p.waitForTimeout(500); await p.keyboard.press('e')
    const s = await p.until((s) => s.path === '/main' && s.say.startsWith('Well?')); await p.shot('back')
    ok('next to them, shop lit, dark', Math.abs(s.h - s.x) < 1200 && s.mask === 1 && s.night, s)
    await p.waitForTimeout(1500); await p.keyboard.down('d'); void steer(p).catch(() => {}); await p.until((s) => s.say.startsWith('The job application')); p.stop(); await p.keyboard.up('d'); await p.waitForTimeout(900); await p.shot('application')
    await p.waitForTimeout(800)
    await p.reload(); await p.until((s) => s.say.startsWith('There you are')); const r = await p.until((s) => s.mask >= 1); await p.waitForTimeout(500); await p.shot('reload'); ok('reload goes on', r.night, r); await p.waitForTimeout(1500)
    await p.keyboard.down('d'); void steer(p).catch(() => {}); await p.until((s) => s.say.startsWith('The job'), 9000); p.stop(); await p.keyboard.up('d'); await p.waitForTimeout(600)
    await stand(p, 'application'); await p.waitForTimeout(1200); await p.shot('clerk'); await p.waitForTimeout(3500); await p.keyboard.press('e')
    await p.until((s) => s.path === '/application'); await p.waitForSelector('.hawg-call', { timeout: 15000 }); await p.waitForTimeout(400); await p.shot('site-call'); clean(ok, p); await p.context().close()
  },
  async skip(ok) {
    const p = await start('skip'); await p.keyboard.press('Escape'); const s = await p.until((s) => !s.night, 2000); await p.waitForTimeout(500); await p.shot('roam'); ok('light at once', !s.night)
    await p.waitForTimeout(2500); await p.reload(); await p.waitForTimeout(4000); let r = await see(p); ok('does not ask again', !r.night && !r.keys.length, r)
    await stand(p, 'intro'); r = await p.until((s) => s.keys.length === 3 && s.night, 1500); await p.waitForTimeout(900); await p.shot('marker')
    ok('asks on the marker, with a glow', r.say.startsWith('You again') && await p.locator('[data-layout-id="experience"] .outline-lines[data-on]').count() > 0, r)
    await p.keyboard.down('a'); await p.until((s) => !s.night && !s.say, 3000); await p.keyboard.up('a'); ok('stepping away ends it', true)
    await stand(p, 'intro'); await p.until((s) => s.keys.length === 3); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.until((s) => !s.night, 2000); await p.waitForTimeout(1000); ok('Esc on the marker stays quiet', !(await see(p)).night)
    await p.until((s) => s.other?.includes('Talk')); await p.waitForTimeout(400); await p.shot('hint'); await p.keyboard.press('e'); await p.until((s) => s.keys.length === 3)
    await p.keyboard.press('2'); await p.keyboard.down('d'); await p.until((s) => s.x > 1150); await p.keyboard.up('d'); await p.until((s) => s.keys.length === 1); await p.waitForTimeout(800); await p.shot('quit?')
    await p.keyboard.press('Escape'); r = await p.until((s) => !s.night, 2000); await p.until((s) => Math.abs(s.h - 990) < 1); ok('quits', true)
    await p.waitForTimeout(1200); await stand(p, { x: 3, y: 90 }); await p.waitForTimeout(400); await stand(p, 'intro'); r = await p.until((s) => s.keys.length === 3); await p.waitForTimeout(700); await p.shot('paused'); ok('kept the place', r.keys[0].includes('Carry on'), r)
    await p.keyboard.press('1'); await p.waitForTimeout(700); r = await see(p); ok('carries on', r.night, r); clean(ok, p); await p.context().close()
  },
  async pass(ok) {
    const p = await start('pass'); await p.keyboard.down('d'); const s = await p.until((s) => !s.night, 6000); await p.keyboard.up('d'); ok('walking past dismisses', s.x > 1200, s); await p.shot('passed'); await p.context().close()
    const q = await start('teleport'); await stand(q, 'pet'); await q.waitForTimeout(1200); const r = await see(q); ok('teleport dismisses', r.keys.length === 0, r); await q.shot('pet'); clean(ok, q); await q.context().close()
  },
}, { parallel: 7 })
