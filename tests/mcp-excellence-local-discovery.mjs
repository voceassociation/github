import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {handlePublicMcp} from '../voce-public-mcp.mjs';
const env={ASSETS:{fetch(){throw Error('Discovery must not access assets')}}};
for(const method of ['initialize','tools/list']){
 const samples=[];
 for(let i=0;i<520;i++){
  const start=performance.now();
  const response=await handlePublicMcp(new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:i,method,params:method==='initialize'?{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'local-probe',version:'1'}}:{}})}),env);
  const body=await response.json();assert.equal(response.status,200);assert.equal(body.id,i);assert.ok(body.result&&!body.error);
  if(i>=20)samples.push(performance.now()-start);
 }
 samples.sort((a,b)=>a-b);
 const q=p=>samples[Math.ceil(p*samples.length)-1];
 console.log(JSON.stringify({scope:'local Node request construction, handler and response parsing; no network',method,n:samples.length,p50Ms:q(.5),p95Ms:q(.95),p99Ms:q(.99),maxMs:q(1)}));
}
