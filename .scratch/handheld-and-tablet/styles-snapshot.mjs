// node styles-snapshot.mjs before|after|diff. Every computed style of every chat and call state, to prove that moving rules around changes nothing.
import { readFileSync, writeFileSync } from 'node:fs'
import { launch, open } from './harness.mjs'
const S = '/private/tmp/claude-501/-Users-msv-codeforfun-prehog/98d98327-bf88-4534-9d1c-9c37b3c1e1fe/scratchpad/'
const mode = process.argv[2]
if (mode === 'diff') {
  const [a, b] = ['before', 'after'].map((n) => JSON.parse(readFileSync(`${S}styles-${n}.json`)))
  const seen = {}; let n = 0
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const [x, y] = [a[k] ?? [], b[k] ?? []]
    if (x.length !== y.length) console.log('COUNT', k, x.length, y.length)
    for (let i = 0; i < Math.min(x.length, y.length); i++) { n++
      if (x[i].id !== y[i].id) { console.log('ID', k, x[i].id, y[i].id); break }
      for (const p in x[i].s) if (x[i].s[p] !== y[i].s[p] && !(p.startsWith('border-') && x[i].s[p].startsWith('0px') && y[i].s[p].startsWith('0px'))) (seen[`${x[i].id} {${p}: ${x[i].s[p]} -> ${y[i].s[p]}}`] ??= []).push(k)
    }
  }
  console.log(n, 'elements compared,', Object.keys(seen).length, 'differences'); for (const [d, ks] of Object.entries(seen).slice(0, 60)) console.log(d.slice(0, 330), '\n    ', ks.slice(0, 4).join(' '), ks.length)
  process.exit()
}
const res = {}
const grab = (p) => p.evaluate(() => {
  const roots = document.querySelectorAll('.open-window, .chrome-panel:popover-open, .device-menu, .deck-controls')
  const P = ['color','background-color','background-image','background-size','background-position','border-top','border-right','border-bottom','border-left','border-top-left-radius','border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius','box-shadow','outline','outline-offset','padding','margin','width','height','min-width','min-height','max-width','max-height','display','flex','gap','align-items','align-self','justify-content','grid-template','font','text-align','white-space','opacity','transform','translate','position','top','left','right','bottom','z-index','visibility','overflow','aspect-ratio','transition','content','cursor','vertical-align','clip-path']
  const out = []
  for (const r of roots) for (const e of [r, ...r.querySelectorAll('*')]) for (const pseudo of [null, '::before', '::after', ...(e.matches('textarea') ? ['::placeholder'] : [])]) {
    const c = getComputedStyle(e, pseudo); if ((pseudo === '::before' || pseudo === '::after') && c.content === 'none') continue
    const s = {}; for (const p of P) s[p] = c.getPropertyValue(p)
    out.push({ id: `${e.localName}.${String(e.className.baseVal ?? e.className).split(' ').slice(0, 3).join('.')}${pseudo ?? ''}`, s })
  }
  return out
})
const b = await launch()
const live = (p, x = {}) => p.evaluate((x) => __mock.set((s) => ({ activeCall: { ...s.activeCall, status: 'in-progress', startedAt: null, myAudio: true, theirAudio: false, ...x } })), x)
const run = async (w, h, touch) => {
  const p = await open(b, { width: w, height: h, touch, dpr: 1, comms: 'handheld', reducedMotion: 'reduce' })
  const snap = async (n) => { await p.waitForTimeout(150); res[`${w}-${n}`] = await grab(p) }
  const hover = async (sel, n) => { if (touch) return; const els = await p.locator(sel).all(); for (const [i, e] of els.entries()) if (await e.isVisible()) { await e.hover({ force: true }); await snap(`${n}-hover${i}`); if (n !== 'list') { await p.mouse.down(); await snap(`${n}-active${i}`); await p.mouse.move(700, 5); await p.mouse.up() } } ; await p.mouse.move(700, 5) }
  const click = (l) => (touch ? l.tap() : l.click())
  await p.evaluate(() => __mock.set((s) => ({ messages: [...s.messages, { _id: 'new', chatId: 'c1', userId: 'u1', type: 'dm', body: 'Are you there?', _creationTime: Date.now() }] })))
  await click(p.locator('.window-sign, .deck-controls .ink-button', { hasText: 'Chats' }).first()); await snap('list')
  await hover('.chrome-panel button', 'list')
  await click(p.locator('.person', { hasText: 'Marta' }).first()); await p.waitForTimeout(500); await snap('chat')
  await hover('.open-window button', 'chat')
  await p.locator('textarea').fill('Hi'); await snap('chat-focus')
  await p.keyboard.press('Tab'); await snap('chat-send-focus')
  await p.evaluate(() => (__mock.failSends = true)); await click(p.getByRole('button', { name: 'Send' })); await snap('chat-alert')
  if (touch) { await click(p.getByRole('button', { name: 'Full screen' })); await snap('chat-full'); await click(p.getByRole('button', { name: 'All chats' })); await snap('list-full'); await p.keyboard.press('Escape'); await click(p.getByRole('button', { name: 'Back to split screen' })); await click(p.getByRole('button', { name: 'All chats' })); await snap('list-over-chat'); await p.keyboard.press('Escape') }
  await click(p.getByRole('button', { name: /^Call / })); await p.waitForTimeout(500); await snap('call-preparing')
  await hover('.open-window[data-kind=rtc] button', 'call-preparing')
  await p.evaluate(() => __mock.set((s) => ({ activeCall: { ...s.activeCall, status: 'awaiting-response' } }))); await snap('call-waiting')
  await live(p); await snap('call-live'); await hover('.open-window[data-kind=rtc] button', 'call-live')
  await click(p.getByRole('button', { name: 'Choose microphone' })); await snap('call-devices'); await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  if (touch) { await click(p.getByRole('button', { name: 'Shrink below the street' })); await snap('chat-and-strip'); await click(p.locator('.open-window[data-kind=chat]').getByRole('button', { name: 'Full screen' })); await snap('chat-full-and-strip'); await click(p.locator('.open-window[data-kind=chat]').getByRole('button', { name: 'Back to split screen' })) }
  await click(p.locator('.open-window[data-kind=chat]').getByRole('button', { name: 'Close' })); await snap('call-alone')
  await live(p, { myVideo: true, theirVideo: true }); await snap('call-video')
  await p.evaluate(() => __mock.set((s) => ({ activeCall: { them: 'u3', role: 'participant', status: 'awaiting-response' } }))); await snap('incoming')
  if (touch) { await click(p.locator('[data-kind=rtc]').getByRole('button', { name: 'Full screen' })); await snap('incoming-full') }
  console.log(w, h, p.errors.slice(0, 2)); await p.context().close()
}
const r = await Promise.allSettled([run(1440, 900, false), run(390, 844, true), run(320, 568, true)])
r.forEach((x) => x.reason && console.log('FAIL', x.reason.stack.slice(0, 600)))
writeFileSync(`${S}styles-${mode}.json`, JSON.stringify(res)); console.log(Object.keys(res).length, 'states'); await b.close()
