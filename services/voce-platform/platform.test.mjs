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
