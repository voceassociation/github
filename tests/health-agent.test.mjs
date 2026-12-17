import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {runHealthAgents} from '../health-agent-models.mjs';
const html=await readFile(new URL('../health-agent.html',import.meta.url),'utf8');
const js=await readFile(new URL('../health-agent-ui.mjs',import.meta.url),'utf8');
const nodes=new Map();
function element(){return {children:[],textContent:'',value:'',disabled:false,replaceChildren(){this.children=[]},append(...v){this.children.push(...v)},addEventListener(k,fn){this[k]=fn}}}
const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
const mock={document:{getElementById:get,createElement:element},URL,URLSearchParams,AbortController,setTimeout,clearTimeout,fetch:async url=>({ok:true,json:async()=>String(url).includes('corpus.json')?{items:[{title:'Glioma study',canonical_url:'https://voce.life/archive/2026/11/01/glioma',text:'glioma'},{title:'Unsafe',canonical_url:'https://example.com/archive/x',text:'glioma'}]}:{resultList:{result:[{id:'123',source:'MED',title:'Example trial',pubYear:'2026',pubType:'clinical trial'},{id:'123',source:'MED',title:'Duplicate'}]}}})};
vm.runInNewContext(js,mock);
get('topic').value='neuro';get('mode').value='all';
await get('research').submit({preventDefault(){}});
assert.equal(get('voce').children.length,1);
assert.equal(get('literature').children.length,1);
assert.match(get('trace').textContent,/Both source sets/);
assert.equal(get('go').disabled,false);
const records=[{title:'Review of glioma',type:'review'}];let calls=0;
const cloudAI={run:async()=>{calls++;return {response:'["S1"]'}}};
let r=await runHealthAgents({topic:'neuro',records,cloudAI});assert.equal(calls,0);assert.equal(r.results.every(x=>x.status==='disabled'),true);
r=await runHealthAgents({topic:'neuro',records,cloudAI,freePlanConfirmed:true,localDeepSeek:async()=>({response:'["S1"]'})});assert.equal(calls,2);assert.deepEqual(r.agreement,['S1']);assert.equal(r.results.length,3);
r=await runHealthAgents({topic:'neuro',records,localDeepSeek:async()=>({response:'["invented"]'})});assert.equal(r.results[1].status,'invalid-output');assert.deepEqual(r.agreement,[]);
console.log('PASS: corpus filtering, deduplication, retrieval UI, free-plan gate, model adapters, invalid citations.');

// Public-source smoke checks are distinct from deterministic retrieval tests.
// A transient source/network failure must be retried within a bounded budget;
// invalid schemas and permanent HTTP errors still fail the release gate.
async function fetchLiveJson(name,url,{fetcher=fetch,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),attempts=3,timeout=60000,log=console.log}={}){
 for(let attempt=1;attempt<=attempts;attempt++){
  const started=Date.now();
  let response;
  try{
   response=await fetcher(url,{signal:AbortSignal.timeout(timeout),headers:{Accept:'application/json'}});
   if(!response.ok){
    const error=new Error('HTTP '+response.status);
    error.retryable=response.status===408||response.status===429||response.status>=500;
    try{await response.body?.cancel()}catch{}
    throw error;
   }
   const payload=await response.json();
   log(name+': HTTP '+response.status+'; JSON received in '+(Date.now()-started)+' ms (attempt '+attempt+')');
   return payload;
  }catch(error){
   const retryable=error.retryable===true||['TimeoutError','AbortError','TypeError'].includes(error.name);
   const detail=name+' attempt '+attempt+'/'+attempts+' after '+(Date.now()-started)+' ms: '+error.name+' '+error.message;
   log(detail);
   if(!retryable||attempt===attempts)throw new Error(detail,{cause:error});
   await wait(1000*2**(attempt-1));
  }
 }
 throw new Error(name+': exhausted attempts');
}
const noWait=async()=>{};
const noLog=()=>{};
let retries=0;
const recovered=await fetchLiveJson('synthetic timeout','https://example.invalid',{fetcher:async()=>{if(++retries===1)throw new DOMException('synthetic timeout','TimeoutError');return {ok:true,status:200,json:async()=>({ok:true})}},wait:noWait,log:noLog});
assert.deepEqual(recovered,{ok:true});assert.equal(retries,2);
let permanent=0;
await assert.rejects(fetchLiveJson('synthetic permanent error','https://example.invalid',{fetcher:async()=>{permanent++;return {ok:false,status:404}},wait:noWait,log:noLog}),/synthetic permanent error.*HTTP 404/);assert.equal(permanent,1);
let exhausted=0;
await assert.rejects(fetchLiveJson('synthetic unavailable','https://example.invalid',{fetcher:async()=>{exhausted++;return {ok:false,status:503}},wait:noWait,log:noLog}),/synthetic unavailable attempt 3\/3.*HTTP 503/);assert.equal(exhausted,3);
console.log('PASS: bounded retry on transient errors, fail-closed permanent HTTP errors and exhausted retries.');

if(process.env.VOCE_HEALTH_LIVE==='1'){
 const query=new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');query.search=new URLSearchParams({query:'glioma',format:'json',pageSize:'2',resultType:'core'});
 const sources=[
  ['VOCE corpus','https://voce.life/data/corpus.json',c=>Array.isArray(c.items)&&c.items.length>0],
  ['Europe PMC',query,p=>Array.isArray(p.resultList?.result)&&p.resultList.result.length>0]
 ];
 const results=await Promise.allSettled(sources.map(async ([name,url,valid])=>{
  const payload=await fetchLiveJson(name,url);
  assert.ok(valid(payload),name+': expected non-empty records');
  console.log('PASS: '+name+' live response and non-empty records.');
 }));
 const failures=results.filter(x=>x.status==='rejected').map(x=>x.reason.message);
 assert.deepEqual(failures,[],'Live public sources failed: '+failures.join('; '));
 console.log('PASS: live VOCE corpus and Europe PMC public API respond.');
}
