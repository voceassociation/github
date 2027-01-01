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

test('operator routing respects capabilities, preflights alias and caps attempts',async()=>{
 const {routeProviderTask}=await import('./provider-benchmark.mjs');
 const calls=[];
 const task={dataClass:'synthetic',kind:'research',languages:['hi'],prompt:'Test',backend:'cpu'};
 const rows=[entry(21001,{id:'tencent-1',family:'tencent',model:'first',languages:['hi']}),
   entry(21002,{id:'sarvam-1',family:'sarvam',model:'second',languages:['hi']}),
   entry(21003,{id:'ibm-1',family:'ibm',model:'third',languages:['hi']}),
   entry(21004,{id:'qwen-1',family:'qwen',model:'fourth',languages:['en']})];
 const fetchFn=async(url,opts)=>{
   calls.push(url);
   if(url.endsWith('/v1/models'))return new Response(JSON.stringify({data:[{id:url.includes(':21002')?'second':'unlisted'}]}));
   const p=JSON.parse(opts.body);assert.equal(p.model,'second');
   return new Response(JSON.stringify({model:'second',choices:[{message:{content:'fixture answer'}}]}));
 };
 const r=await routeProviderTask(task,rows,{fetchFn});
 assert.equal(r.status,'ok');assert.equal(r.provider,'sarvam-1');assert.equal(r.eligibleWorkers,3);
 assert.equal(r.attempts.length,2);assert.equal(r.proof.aliasChecked,true);
 assert.equal(r.proof.externalModelAttribution,'unverified');
 assert.deepEqual(calls,['http://127.0.0.1:21001/v1/models','http://127.0.0.1:21002/v1/models','http://127.0.0.1:21002/v1/chat/completions']);
 calls.length=0;
 for(const invalid of [{...task,dataClass:'private'},{...task,languages:[]},{...task,url:'https://example.invalid'}])await assert.rejects(routeProviderTask(invalid,rows,{fetchFn}),/Invalid public/);
 assert.equal(calls.length,0);
});

test('Z.ai and Kimi are declared candidates only, still subject to rights and cost checks',()=> {
  assert.equal(validateInventory([entry(21001,{family:'zai'}),entry(21002,{id:'kimi-1',family:'kimi'})]).length,2);
  assert.throws(()=>validateInventory([entry(21001,{family:'kimi',zeroAdditionalCostConfirmed:false})]),/Inventory refused/);
});
test('research benchmark never executes on a coding-only declared worker',async()=>fixture(async(port,count)=>{
 const r=await benchmark([entry(port,{kinds:['coding']})],{run:true});
 assert.equal(count(),0);assert.ok(r.receipts[0].runs.every(x=>x.status==='not_declared'));
}));
test('oversized loopback discovery and inference responses fail closed',async()=>{
 const {routeProviderTask}=await import('./provider-benchmark.mjs');
 const rows=[entry(21001)];const task={dataClass:'synthetic',kind:'research',languages:['en'],prompt:'Test'};
 let posts=0;
 const oversized=()=>new Response(JSON.stringify({data:'x'.repeat(262145)}));
 const a=await routeProviderTask(task,rows,{fetchFn:async(url)=>{if(url.endsWith('/v1/models'))return oversized();posts++;return oversized();}});
 assert.equal(a.status,'unavailable');assert.equal(posts,0);
 const b=await routeProviderTask(task,rows,{fetchFn:async(url)=>{if(url.endsWith('/v1/models'))return new Response(JSON.stringify({data:[{id:'fixture-alias'}]}));posts++;return oversized();}});
 assert.equal(b.status,'unavailable');assert.equal(posts,1);
});
