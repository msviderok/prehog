const {chromium}=require(require('fs').readFileSync('/tmp/prehog-engine-checkdir','utf8').trim()+'/node_modules/playwright-core');
const assert=require('node:assert');
(async()=>{let browser=await chromium.launch({channel:'chrome'});try{let page=await browser.newPage({viewport:{width:1440,height:940}});page.setDefaultTimeout(1800);page.on('pageerror',console.error)
for(let v of ['B'])for(let width of [320,420,560]){
await page.goto('file://'+__dirname+'/mockup.html?v='+v+'&width='+width)
await page.click('#sheet');await page.keyboard.press('ArrowRight');await page.click('#apply')
if(width===420)await page.screenshot({path:v+'.png'})
await page.click('#jump');await page.fill('#line','None');await page.click('#save')
assert(await page.evaluate(()=>flag.textContent==='Reviewed'&&credit.textContent.includes('Crop')&&scrollBox.scrollWidth<=scrollBox.clientWidth))
if(width===420&&v==='B')await page.screenshot({path:'credits.png'})
await page.selectOption('#scope',{index:1});await page.fill('#author','Test');await page.click('#save');await page.click('#inherit');assert(await page.inputValue('#author')!=='Test')
console.log(v,width,'pass')
}}finally{await browser.close()}})()
