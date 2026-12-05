import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('/tmp/voce-health-screens',{recursive:true});
const browser=await chromium.launch({headless:true});
try {
for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:950}});
 await page.route('**/data/corpus.json',r=>r.fulfill({json:{items:[{title:'Glioma research',canonical_url:'https://voce.life/archive/2026/11/01/glioma',text:'glioma'}]}}));
 await page.route('https://www.ebi.ac.uk/europepmc/webservices/rest/search?**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{resultList:{result:[{id:'123',source:'MED',title:'Example glioma trial',pubYear:'2026',pubType:'clinical trial'}]}}}));
 for(const lang of ['en','fr','it']){
  const prefix=lang==='en'?'':'/'+lang;
  const response=await page.goto('http://127.0.0.1:8765'+prefix+'/health-agent.html',{waitUntil:'load'});
  assert.equal(response.status(),200);
  assert.equal(await page.locator('html').getAttribute('lang'),lang);
  const css=await page.evaluate(()=>({heading:getComputedStyle(document.querySelector('h1')).fontFamily,body:getComputedStyle(document.body).fontFamily,background:getComputedStyle(document.body).backgroundColor,headingColor:getComputedStyle(document.querySelector('h1')).color,overflow:document.documentElement.scrollWidth>innerWidth+1}));
  assert.match(css.heading,/Cormorant Garamond/);assert.match(css.body,/Inter/);assert.equal(css.background,'rgb(251, 250, 246)');assert.equal(css.headingColor,'rgb(18, 62, 51)');assert.equal(css.overflow,false);
  assert.equal(await page.locator('#medical-technologies .health-tech-card').count(),7);
  for(const topic of ['breast','bone','retina','aging'])assert.equal(await page.locator('#topic option[value="'+topic+'"]').count(),1);
  assert.equal(await page.locator('#mode option[value="india"]').count(),1);
  await page.locator('[data-health-topic="bone"]').click();assert.equal(await page.locator('#topic').inputValue(),'bone');
  await page.selectOption('#topic','neuro');await page.locator('#go').click();await page.waitForSelector('#voce article');await page.waitForSelector('#literature article');
  await page.screenshot({path:'/tmp/voce-health-screens/'+lang+'-'+width+'.png',fullPage:true});
  console.log('PASS: rendered '+lang+' '+width+'px; native typography, colors, no horizontal overflow, mock search.');
  await page.goto('http://127.0.0.1:8765'+prefix+'/applied.html',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('.applied-hero a[href="'+prefix+'/health-agent"]').count(),1);
 }
 await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('.hero a[data-home-route="health-agent"]').count(),1);
 assert.equal(await page.locator('.guide-pathway[data-home-route="health-agent"]').count(),1);
 await page.close();
}
}finally{await browser.close()}
