import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch();
try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900}});
  await p.route('**/mcp',async route=>{
   const m=route.request().postDataJSON();if(m.method==='notifications/initialized')return route.fulfill({status:202,body:''});
   const h={id:'topic:tech-fr',title:'VOCE santé',url:'https://voce.life/fr/health-agent#medical-technologies'};
   const result=m.method==='initialize'?{protocolVersion:'2025-11-25',serverInfo:{name:'voce-public-research'}}:m.params.name==='search'?{structuredContent:{results:[h]}}:{structuredContent:{...h,text:'Documentary research only.',metadata:{type:'topic-overview',scope:'Not clinical validation'}}};
   return route.fulfill({json:{jsonrpc:'2.0',id:m.id,result}})
  });
  for(const lang of ['en','fr','it']){
   const prefix=lang==='en'?'':'/'+lang;
   const r=await p.goto('http://127.0.0.1:8765'+prefix+'/intelligence.html',{waitUntil:'load'});assert.equal(r.status(),200);
   assert.equal(await p.locator('html').getAttribute('lang'),lang);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await p.locator('#vi-query').fill('mammographie DXA');await p.locator('#vi-consent').check();await p.locator('#vi-go').click();
   await p.locator('#vi-results article').waitFor();
   assert.equal(await p.locator('#vi-results article a').getAttribute('href'),'https://voce.life/fr/health-agent#medical-technologies');
   assert.match(await p.locator('#vi-packet').inputValue(),/https:\/\/voce\.life/);
   assert.equal(await p.locator('.vi-provider-grid a').count(),6);
   await p.locator('#vi-answer').fill('Test [S1] [S99]');await p.locator('#vi-check').click();
   assert.match(await p.locator('#vi-audit').innerText(),/99/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   console.log('PASS intelligence browser',lang,width);
  }
  await p.close()
 }
}finally{await b.close()}
