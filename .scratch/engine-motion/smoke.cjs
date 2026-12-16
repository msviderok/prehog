const {chromium}=require(require('fs').readFileSync('/tmp/prehog-engine-checkdir','utf8').trim()+'/node_modules/playwright-core');
(async()=>{let browser=await chromium.launch({channel:'chrome'}),page=await browser.newPage({viewport:{width:1080,height:700}});page.on('pageerror',console.error)
for(let v of ['B'])for(let width of ['',390,600]){
await page.goto('file://'+__dirname+'/mockup.html?v='+v+(width?'&width='+width:''))
await page.locator('#grid button').nth(2).hover({timeout:2000})
console.log(v,width,await page.evaluate(()=>[label.innerText,panel.scrollHeight-panel.clientHeight,big.height,grid.children.length]))
await page.click('#toggle');await page.waitForTimeout(200);await page.click('#toggle');await page.evaluate(()=>{for(const a of document.getAnimations()){a.pause();a.currentTime=24}})
if(!width)await page.screenshot({path:v+'.png'})}await browser.close()})()
