import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { benchmark, validateInventory, cases } from './provider-benchmark.mjs';
const entry=(port,overrides={})=>({id:'local-fixture',family:'mistral',model:'fixture-alias',revision:'a'.repeat(40),port,backend:'cpu',languages:['en','fr','zh','hi'],zeroAdditionalCostConfirmed:true,rightsAndRegionConfirmed:true,localOrAuthorizedTunnel:true,...overrides});
async function fixture(fn,{listed=true,mismatch=false,wrong=false,missingModel=false,fail=false}={}) {
  let posts=0; const server=createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/v1/models'){res.end(JSON.stringify({data:listed?[{id:'fixture-alias'}]:[]}));return;}
    if(req.url==='/v1/chat/completions'&&req.method==='POST'){
      posts++;let body='';for await(const c of req)body+=c;
      const p=JSON.parse(body);const hit=cases.find(x=>x.prompt===p.messages[0].content);
      assert.equal(p.model,'fixture-alias');assert.ok(hit);assert.equal(p.max_tokens,512);
      if(fail){res.statusCode=503;res.end('{}');return;}
      res.end(JSON.stringify({...(missingModel?{}:{model:mismatch?'other':'fixture-alias'}),choices:[{message:{content:wrong?'wrong':hit.expected}}]}));return;
    }res.statusCode=404;res.end('{}');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {await fn(server.address().port,()=>posts);}finally{await new Promise(resolve=>server.close(resolve));}
}

test('validate all entries before networking; reject unconfirmed cost or rights, duplicate, unpinned, unknown family',async()=>{
  let calls=0;const fake=async()=>{calls++;throw Error('never');};
  for(const override of [{zeroAdditionalCostConfirmed:false},{rightsAndRegionConfirmed:false},{localOrAuthorizedTunnel:false},{revision:'main'},{family:'mgx'},{port:0},{languages:['xx']},{revision:'0'.repeat(40)}])
    await assert.rejects(benchmark([entry(12345),entry(12346,{id:'invalid',...override})],{fetchFn:fake}),/Inventory refused/);
  assert.throws(()=>validateInventory([entry(12345),entry(12345,{id:'second'})]),/Inventory refused/);assert.equal(calls,0);
});
test('status never posts and does not imply inference',async()=>fixture(async(port,count)=>{
  const r=await benchmark([entry(port)]);assert.equal(count(),0);assert.equal(r.receipts[0].state,'listed_only');assert.equal(r.referenceStatus,'mistral_reference_missing');
}));
test('all five synthetic fixtures are scored, actual model identity remains unverified',async()=>fixture(async(port,count)=>{
  const r=await benchmark([entry(port)],{run:true});assert.equal(count(),5);assert.equal(r.receipts[0].runs.filter(x=>x.pass).length,5);assert.equal(r.externalModelAttribution,'unverified');assert.equal(r.referenceStatus,'mistral_response_observed');assert.ok(r.comparisons.every(x=>x.referenceObserved));
}));
test('unlisted model never receives prompt',async()=>fixture(async(port,count)=>{
  const r=await benchmark([entry(port)],{run:true});assert.equal(count(),0);assert.equal(r.receipts[0].state,'not_listed');
},{listed:false}));
for(const opts of [{mismatch:true},{missingModel:true},{fail:true}])test('alias mismatch, missing alias or HTTP error fails closed: '+JSON.stringify(opts),async()=>fixture(async(port,count)=>{
 const r=await benchmark([entry(port,{languages:['fr']})],{run:true});assert.equal(count(),1);assert.equal(r.receipts[0].state,'no_inference_response');assert.equal(r.receipts[0].runs.find(x=>x.caseId==='fr-1').pass,null);assert.equal(r.referenceStatus,'mistral_reference_missing');
},opts));
test('wrong output is an observed failure, not a missing result',async()=>fixture(async(port,count)=>{
 const r=await benchmark([entry(port,{family:'sarvam',languages:['hi']})],{run:true});assert.equal(count(),1);assert.equal(r.receipts[0].runs.find(x=>x.caseId==='hi-1').pass,false);assert.equal(r.receipts[0].runs.find(x=>x.caseId==='en-1').pass,null);assert.equal(r.referenceStatus,'mistral_reference_missing');
},{wrong:true}));
test('empty registry means unavailable, not zero scores',async()=>{
 const r=await benchmark([],{run:true});assert.equal(r.receipts.length,0);assert.equal(r.referenceStatus,'mistral_reference_missing');assert.ok(r.configuredFamilies.every(x=>x.configured===0));
});
