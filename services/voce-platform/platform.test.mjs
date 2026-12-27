// This is the entry point of the existing VOCE Compute Intelligence Benchmark workflow.
import './provider-benchmark.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeServer} from './server.mjs';
import {publicPlatform} from '../../voce-platform-public.mjs';
import {readFile} from 'node:fs/promises';
const data=await Promise.all(['compute','intelligence','open-benchmark'].map(n=>readFile(new URL('../../data/voce-'+n+'-v1.json',import.meta.url),'utf8').then(JSON.parse)));
test('hardware records: exactly 1024 shots, recomputed rates, no implied cost or audit',()=>{
 const rows=data[2].hardware;
 assert.equal(data[2].auditStatus,'awaiting-independent-ARGOS-review');
 for(const r of rows){assert.equal(Object.values(r.counts).reduce((a,b)=>a+b),1024);assert.equal(r.evenParityRate,(r.counts['00']+r.counts['11'])/1024);assert.equal(r.costUSD,null)}
 assert.deepEqual(rows.map(r=>r.evenParityRate),rows.map(r=>r.evenParityRate).sort((a,b)=>b-a));
});
test('public routes restrict methods and use only fixed assets',async()=>{
 let calls=0;const assets={fetch:async r=>{calls++;assert.match(new URL(r.url).pathname,/^\/data\/voce-(compute|intelligence|open-benchmark)-v1\.json$/);return new Response('{}')}};
 for(const path of ['/api/v1/compute','/api/v1/intelligence','/api/v1/open-benchmark']){
  assert.equal((await publicPlatform(new Request('https://voce.life'+path),assets)).status,200);
  assert.equal((await publicPlatform(new Request('https://voce.life'+path,{method:'POST'}),assets)).status,405);
 }
 assert.equal(calls,3);assert.equal(await publicPlatform(new Request('https://voce.life/art/vault'),assets),null);
});
test('operator API authenticates, rejects private tasks and returns reproducible receipts',async()=>{
 const token='test-token-not-for-production-123456789';
 const workers=async()=>[{id:'fixture',model:'fixture-only',priority:0,kinds:['research']}];
 const adapter=w=>({...w,enabled:true,capMicros:0,run:async()=>({text:'fixture answer',costMicros:0})});
 const s=makeServer({token,workers,adapter});s.listen(0,'127.0.0.1');await once(s,'listening');
 const url='http://127.0.0.1:'+s.address().port;
 const post=(path,body,auth=true)=>fetch(url+path,{method:'POST',headers:{'content-type':'application/json',...(auth?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 try{
 const graph={dataClass:'synthetic',vertices:2,edges:[[0,1]]};
 assert.equal((await post('/v1/compute',graph,false)).status,403);
 assert.equal((await post('/v1/compute',{...graph,dataClass:'private'})).status,400);
 const r=await post('/v1/compute',graph);assert.equal(r.status,200);const x=await r.json();assert.equal(x.result.classical.optimum,1);assert.match(x.receipt.inputSha256,/^[a-f0-9]{64}$/);
 const m=await post('/v1/inference',{dataClass:'synthetic',kind:'research',prompt:'Fixture'});assert.equal(m.status,200);assert.equal((await m.json()).result.text,'fixture answer');
 }finally{await new Promise(resolve=>s.close(resolve))}
});

test('provider API is operator-only, denies unconfigured and private calls, and never accepts client routes', async()=>{
 const token='fixture-provider-auth-not-production-123456789';
 const s=makeServer({token,providerInventory:async()=>[]});s.listen(0,'127.0.0.1');await once(s,'listening');
 const base='http://127.0.0.1:'+s.address().port;
 const post=(path,body,auth=true)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json',...(auth?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 try {
   const task={dataClass:'synthetic',kind:'research',prompt:'Return only 19.',languages:['en']};
   assert.equal((await post('/v1/provider-status',{dataClass:'synthetic'},false)).status,403);
   const status=await post('/v1/provider-status',{dataClass:'synthetic'});assert.equal(status.status,200);assert.equal((await status.json()).result.receipts.length,0);
   const missing=await post('/v1/provider-inference',task);assert.equal(missing.status,503);assert.equal((await missing.json()).result.attempts.length,0);
   assert.equal((await post('/v1/provider-inference',{...task,dataClass:'private'})).status,400);
   assert.equal((await post('/v1/provider-inference',{...task,endpoint:'https://example.invalid'})).status,400);
 } finally {await new Promise(resolve=>s.close(resolve))}
});

test('authenticated API routes through real loopback HTTP with declared alias, no public exposure',async()=>{
 const {createServer}=await import('node:http');
 let postCount=0;
 const model=createServer(async(req,res)=>{
   res.setHeader('content-type','application/json');
   if(req.url==='/v1/models')return res.end(JSON.stringify({data:[{id:'fixture-model'}]}));
   if(req.url!=='/v1/chat/completions'){res.statusCode=404;return res.end('{}')}
   postCount++;let input='';for await(const chunk of req)input+=chunk;
   assert.equal(JSON.parse(input).model,'fixture-model');
   return res.end(JSON.stringify({model:'fixture-model',choices:[{message:{content:'19'}}]}));
 });
 model.listen(0,'127.0.0.1');await once(model,'listening');
 const token='fixture-operator-token-not-production-123456789';
 const rows=[{id:'fixture-only',family:'qwen',model:'fixture-model',revision:'1'.repeat(40),port:model.address().port,backend:'cpu',languages:['en'],kinds:['research'],zeroAdditionalCostConfirmed:true,rightsAndRegionConfirmed:true,localOrAuthorizedTunnel:true}];
 const api=makeServer({token,providerInventory:async()=>rows});api.listen(0,'127.0.0.1');await once(api,'listening');
 try{
   const r=await fetch('http://127.0.0.1:'+api.address().port+'/v1/provider-inference',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({dataClass:'synthetic',kind:'research',languages:['en'],prompt:'Return only 19.'})});
   assert.equal(r.status,200);const {result,receipt}=await r.json();assert.equal(postCount,1);assert.equal(result.text,'19');assert.equal(result.proof.aliasChecked,true);assert.equal(result.proof.externalModelAttribution,'unverified');assert.equal(receipt.additionalProviderBudgetMicros,0);assert.match(receipt.outputSha256,/^[a-f0-9]{64}$/);
 }finally{await new Promise(resolve=>api.close(resolve));await new Promise(resolve=>model.close(resolve))}
});
