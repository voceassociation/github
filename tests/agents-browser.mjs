import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,mkdir,access} from 'node:fs/promises';
const site='http://127.0.0.1:8765',base='https://voce.life';
const prefixes=['','/fr','/it'];
const sitemap=await readFile('sitemap.xml','utf8');
for(const p of prefixes)for(const s of ['agents','health-agent'])assert.ok(sitemap.includes('<loc>'+base+p+'/'+s+'</loc>'));
await mkdir('/tmp/voce-agents-screens',{recursive:true});
const browser=await chromium.launch({headless:true});
try{for(const width of [375,768,1440]){const page=await browser.newPage({viewport:{width,height:900}});for(const p of prefixes){
 await page.goto(site+p+'/agents.html',{waitUntil:'load'});
 await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--forest').trim()==='#123e33' && getComputedStyle(document.querySelector('.agents-grid')).display==='grid');
 await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.locator('h1').count(),1);
 assert.equal(await page.locator('.agents-card').count(),7);
 assert.equal(await page.locator('.agents-card#mon-assistant-voce').count(),1);
 assert.match(await page.locator('.agents-card#mon-assistant-voce a').getAttribute('href'),/^mailto:contact@voce\.life\?subject=/);
 assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),base+p+'/agents');
 assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/^index,follow/);
 assert.equal(await page.locator('link[hreflang]').count(),4);
 const css=await page.evaluate(()=>({heading:getComputedStyle(document.querySelector('h1')).fontFamily,body:getComputedStyle(document.body).fontFamily,color:getComputedStyle(document.querySelector('h1')).color,bg:getComputedStyle(document.body).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth+1}));
 assert.match(css.heading,/Cormorant Garamond/);assert.match(css.body,/Inter/);assert.equal(css.color,'rgb(18, 62, 51)');assert.equal(css.bg,'rgb(251, 250, 246)');assert.equal(css.overflow,false);
 const urls=await page.locator('.agents-card a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));for(const u of urls){if(u.startsWith('mailto:')){assert.match(u,/^mailto:contact@voce\.life\?subject=/);continue;}assert.ok(u.startsWith('/'));const path=u.split('#')[0];await access(path==='/'?'index.html':path.slice(1)+'.html')}
 await page.locator('summary').first().click();assert.equal(await page.locator('details').first().getAttribute('open'),'');
 await page.screenshot({path:'/tmp/voce-agents-screens/'+(p.slice(1)||'en')+'-'+width+'.png',fullPage:true});
 console.log('PASS: agents '+(p||'en')+' '+width+'px; six local links and one demonstration email, metadata, native typography/colors, FAQ, no horizontal overflow.');
 }
 await page.goto(site+'/index.html',{waitUntil:'domcontentloaded'});assert.equal(await page.locator('header a[data-home-route="agents"]').count(),1);assert.equal(await page.locator('.hero a[data-home-route="agents"]').count(),1);
 await page.close();
}}finally{await browser.close()}
