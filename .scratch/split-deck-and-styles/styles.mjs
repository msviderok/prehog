import { launch, open, out } from './harness.mjs'
const b=await launch()
const live=(p)=>p.evaluate(()=>__mock.set(s=>({activeCall:{...s.activeCall,status:'in-progress',startedAt:Date.now()-83000,myAudio:true,theirAudio:true}})))
const desktop=async(c)=>{const p=await open(b,{width:1440,height:900,dpr:1,comms:c})
 const pick=async n=>{await p.locator('.window-sign',{hasText:'Chats'}).click();await p.locator('.person',{hasText:n}).first().click();await p.waitForTimeout(400)}
 await pick('Marta')
 await p.getByRole('button',{name:/^Call /}).click();await p.waitForTimeout(400);await live(p)
 await p.locator('.window-sign',{hasText:'Chats'}).click();await p.waitForTimeout(1200)
 await p.screenshot({path:out(`style-${c}-desktop.png`)});console.log(c,p.errors.slice(0,3));await p.context().close()}
const mobile=async(c,w,h)=>{const p=await open(b,{width:w,height:h,touch:true,dpr:2,comms:c});const s=n=>p.screenshot({path:out(`style-${c}-mobile${w}-${n}.png`)})
 await p.locator('.deck-controls .ink-button').first().tap();await p.waitForTimeout(350);await s('list')
 await p.locator('.person',{hasText:'Marta'}).first().tap();await p.waitForTimeout(500);await s('chat-split')
 await p.getByRole('button',{name:/^Call /}).tap();await p.waitForTimeout(400);await live(p);await p.waitForTimeout(1100);await s('call-full')
 await p.getByRole('button',{name:'Shrink below the street'}).tap();await p.waitForTimeout(400);await s('chat-and-call')
 await p.getByRole('button',{name:'Close'}).tap();await p.waitForTimeout(400);await s('call-pip')
 console.log(c,w,p.errors.slice(0,3));await p.context().close()}
const only=process.argv[2]
const r=await Promise.allSettled(['paper','handheld','bulletin'].filter(c=>!only||c===only).flatMap(c=>[desktop(c),mobile(c,390,844),mobile(c,320,568)]))
r.forEach(x=>x.reason&&console.log(String(x.reason).slice(0,500)))
await b.close()
