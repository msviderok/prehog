const {chromium}=require('/tmp/personal-check/node_modules/playwright');
const F='file:///Users/msv/codeforfun/prehog/.scratch/personal/mockup.html';
const out=process.argv[2];
const results=[];const ok=(name,cond,info='')=>{results.push([cond?'PASS':'FAIL',name,info])};
(async()=>{const b=await chromium.launch({channel:'chrome'});
for (const V of ['A','B','C']) for (const W of [['desktop',1440,900],['390',390,844]]) {
 const p=await b.newPage({viewport:{width:W[1],height:W[2]},hasTouch:W[0]==='390'});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto(`${F}?v=${V}&w=${W[0]}`);await p.waitForFunction(()=>window.__personal);
 const tag=`${V}/${W[0]}`;
 const st=()=>p.evaluate(()=>{const g=window.__personal;return {x:Math.round(g.P.x),y:Math.round(g.P.y),st:g.P.st,plat:g.P.plat&&g.P.plat.id,near:g.near&&g.near.id,jam:g.jam}});
 const go=async(id)=>{await p.evaluate((id)=>{const g=window.__personal;const t=g.L.things.find(t=>t.id===id);g.goTo(t.x,g.platAt(t.x,t.y,4))},id);
   await p.waitForFunction(()=>!window.__personal.auto,null,{timeout:30000}).catch(()=>{});await p.waitForTimeout(250);return st();};
 // no horizontal overflow of the page
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);ok(`${tag} no page h-scroll`,ov);
 await p.screenshot({path:`${out}/f-${V}-${W[0]}-start.png`});
 for (const id of ['education','hobbies','drums','tv','reader','swing','conspiracy','car','hoops','rocket']) {
   const s=await go(id); ok(`${tag} reach ${id}`, s.near===id, JSON.stringify(s));
   if (['reader','swing','conspiracy','car','hoops','rocket'].includes(id)) { await p.keyboard.press('e'); await p.waitForTimeout(150); }
   if (id==='tv'||id==='drums') await p.screenshot({path:`${out}/f-${V}-${W[0]}-${id}.png`});
 }
 // climb wall manually from hobbies
 await go('hobbies');
 const wall=await p.evaluate(()=>window.__personal.L.climbs[0]);
 await p.evaluate((x)=>{window.__personal.P.x=x},wall.x+wall.w/2);
 await p.keyboard.down('ArrowUp');await p.waitForTimeout(1600);await p.keyboard.up('ArrowUp');
 let s=await st(); ok(`${tag} keyboard climb to top`, s.y===wall.top && s.st==='ground', JSON.stringify(s));
 await p.waitForTimeout(400);await p.screenshot({path:`${out}/f-${V}-${W[0]}-top.png`});
 // tap on the world to walk back down-left (click-to-walk)
 const box=await p.locator('#vp').boundingBox();
 await p.mouse.click(box.x+20,box.y+box.height*0.72);await p.waitForFunction(()=>!window.__personal.auto,null,{timeout:30000}).catch(()=>{});
 s=await st(); ok(`${tag} click-to-walk to ground`, s.plat==='ground', JSON.stringify(s));
 // dialogs + jam
 await go('education'); await p.keyboard.press('e'); await p.waitForTimeout(400);
 ok(`${tag} notebook opens`, await p.evaluate(()=>$('note').open)); await p.screenshot({path:`${out}/f-${V}-${W[0]}-note.png`});
 await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(`${tag} notebook closes`, !(await p.evaluate(()=>$('note').open)));
 await go('drums'); await p.keyboard.press('e'); await p.waitForTimeout(300); ok(`${tag} jam on`, (await st()).jam);
 await p.keyboard.press('f'); await p.keyboard.press('d'); await p.waitForTimeout(80); await p.screenshot({path:`${out}/f-${V}-${W[0]}-jam.png`});
 await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(`${tag} jam off`, !(await st()).jam);
 await go('tv'); await p.keyboard.press('e'); await p.waitForTimeout(300);
 await p.keyboard.press('1'); await p.waitForTimeout(1500);
 const tvs=await p.evaluate(()=>({open:$('tvd').open,tape:window.__personal.tv.tape,playing:window.__personal.tv.playing}));
 ok(`${tag} tv plays tape`, tvs.open&&tvs.tape===0&&tvs.playing, JSON.stringify(tvs));
 await p.screenshot({path:`${out}/f-${V}-${W[0]}-tvd.png`});
 await p.keyboard.press('Escape');
 // konami
 for (const k of ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a']) await p.keyboard.press(k);
 const sec=await p.evaluate(()=>window.__personal.secrets.size); ok(`${tag} all 7 secrets`, sec===7, String(sec));
 await p.screenshot({path:`${out}/f-${V}-${W[0]}-end.png`});
 ok(`${tag} no console errors`, errs.length===0, errs.join(' | '));
 await p.close();
}
for (const r of results) console.log(r.join('  '));
console.log(results.filter(r=>r[0]==='FAIL').length,'failures of',results.length);
await b.close()})();
