import { launch, open, out } from './harness.mjs'
const b = await launch(); const phone = { width: 390, height: 844, touch: true, dpr: 2 }
await Promise.all([['pair', 33.5, {}], ['near', 14.2, {}], ['m-pair', 34, phone]].map(async ([n, x, o]) => { const p = await open(b, { x, ...o }); await p.screenshot({ path: out(`shots/marker-${n}.png`) }); console.log(n, p.errors); await p.close() }))
await b.close()
