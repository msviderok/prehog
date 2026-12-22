// Conversations and dialogs of the street inside the split screen: steers onto the markers with the keys.
import { launch, open } from './harness.mjs'
const S='/private/tmp/claude-501/-Users-msv-codeforfun-prehog/c9116d2f-7877-4bdc-adcd-e679f93ae70a/scratchpad/'
const b=await launch()
const go=async(w,h)=>{const p=await open(b,{width:w,height:h,touch:true,dpr:1.5,guest:true});let n=0;const t0=Date.now()
const hold=async(k,ms)=>{await p.keyboard.down(k);await p.waitForTimeout(ms);await p.keyboard.up(k)}
const at=()=>p.evaluate((w)=>{const c=(e,bottom)=>{const r=e.getBoundingClientRect();return[r.x+r.width/2,bottom?r.bottom:r.y+r.height/2]};const me=[...document.querySelectorAll('[data-player-shadow],.player')].map(e=>c(e,true))[0];return{me,ms:[...document.querySelectorAll('.marker')].map(e=>c(e,true)).filter(m=>m[0]>0&&m[0]<w),lit:document.querySelector('[data-encounter-ui] > .lit')?.textContent}},w)
const seen=new Set()
while(Date.now()-t0<40000&&n<4){const s=await at();if(!s.me){console.log('no player');break}
 if(s.lit&&!seen.has(s.lit)){seen.add(s.lit);await p.waitForTimeout(1300);await p.screenshot({path:`${S}enc${w}-${n++}.png`});console.log(w,s.lit.slice(0,50));await hold('s',900);await hold('d',900);continue}
 const m=s.ms.find(m=>m[0]>s.me[0]-8)
 if(!m){await hold('d',400);continue}
 const dx=m[0]-s.me[0],dy=m[1]-s.me[1]
 if(Math.abs(dx)>14)await hold(dx>0?'d':'a',Math.min(400,Math.abs(dx)*4)); else if(Math.abs(dy)>4)await hold(dy>0?'s':'w',70); else {await p.waitForTimeout(300);const q=await at();if(!q.lit){await hold('d',500)}}
}
console.log(w,n,JSON.stringify(await at()).slice(0,200))}
await Promise.all([go(390,844),go(320,568)]);await b.close()
