const {chromium}=require(require('fs').readFileSync('/tmp/prehog-engine-checkdir','utf8').trim()+'/node_modules/playwright-core');
const assert=require('node:assert');
(async()=>{let browser=await chromium.launch({channel:'chrome'});try{
let page=await browser.newPage({viewport:{width:1440,height:940}});page.setDefaultTimeout(2200);page.on('pageerror',console.error)
for(let v of ['B']){
await page.goto('file://'+__dirname+'/mockup.html?v='+v+'&width=420')
await page.waitForTimeout(250)
await page.locator('[data-i="8"]').hover()
console.log(await page.evaluate(()=>[cols,row,grid.clientHeight/row,big.height,space.childElementCount,label.innerText]))
await page.screenshot({path:v+'.png'})
await page.locator('[data-i="0"]').focus();for(let i=0;i<12;i++)await page.keyboard.press('ArrowDown')
assert(await page.evaluate(()=>grid.scrollTop>0&&space.childElementCount<157))
for(let tab of ['lib','itch']){
await page.click('#'+tab);await page.evaluate(()=>grid.scrollTop=grid.scrollHeight);await page.waitForTimeout(90)
assert(await page.evaluate(()=>!!space.querySelector('[data-i="'+(items.length-1)+'"]')&&space.childElementCount<items.length))
}
for(let w of [566,150]){let g=await page.locator('#grip').boundingBox();await page.mouse.move(g.x+5,300);await page.mouse.down();await page.mouse.move(1440-w,300,{steps:6});await page.mouse.up();await page.waitForTimeout(210);assert.equal(await page.evaluate(()=>width),w===566?560:0)}
await page.click('#toggle');assert.equal(await page.evaluate(()=>width),560)
}}finally{await browser.close()}})()
