import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const endpoint=process.env.MCP_ENDPOINT;
assert.ok(endpoint,'Set MCP_ENDPOINT to the verified public endpoint');
const u=new URL(endpoint);assert.equal(u.origin,'https://voce.life');assert.ok(!u.search&&!u.hash&&!u.username&&!u.password);
const security=[];
let id=0,session,version='2025-11-25';
const samples=[],errors=[];
async function rpc(method,params,notification=false){
 const start=performance.now();
 const headers={'content-type':'application/json',accept:'application/json, text/event-stream','mcp-protocol-version':version};
 if(session)headers['mcp-session-id']=session;
 const body={jsonrpc:'2.0',method,params};if(!notification)body.id=++id;
 const r=await fetch(u,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
 assert.ok(r.ok,'HTTP '+r.status); security.push({method,hsts:r.headers.get('strict-transport-security'),nosniff:r.headers.get('x-content-type-options'),cacheControl:r.headers.get('cache-control')});session=r.headers.get('mcp-session-id')||session;
 if(notification)return;
 const j=await r.json();assert.equal(j.id,body.id);assert.ok(j.result&&!j.error&&!j.result.isError);
 samples.push({method:method==='tools/call'?params.name:method,ms:Math.round(performance.now()-start)});return j.result;
}
try{
 const init=await rpc('initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'voce-excellence-probe',version:'1.0.0'}});version=init.protocolVersion;
 await rpc('notifications/initialized',{},true);
 const list=await rpc('tools/list',{});
 console.log(JSON.stringify({toolContract:list.tools.map(t=>({name:t.name,annotations:t.annotations,parameters:Object.entries(t.inputSchema?.properties||{}).map(([name,p])=>({name,description:!!p.description,examples:!!p.examples?.length})),outputSchema:!!t.outputSchema}))}));
 const pairs=Number(process.env.PROBE_PAIRS||5);assert.ok(Number.isInteger(pairs)&&pairs>=5&&pairs<=50);
 for(let i=0;i<pairs;i++){const s=await rpc('tools/call',{name:'search',arguments:{query:'agent identity'}});const hit=s.structuredContent?.results?.[0];assert.ok(hit?.id);await rpc('tools/call',{name:'fetch',arguments:{id:hit.id}});if(pairs>5)await new Promise(resolve=>setTimeout(resolve,200))}
 const handshakes=Number(process.env.PROBE_HANDSHAKES||0);assert.ok(Number.isInteger(handshakes)&&handshakes>=0&&handshakes<=20);
 for(let i=0;i<handshakes;i++){
  session=undefined;version='2025-11-25';
  const next=await rpc('initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'voce-excellence-probe',version:'1.0.0'}});
  version=next.protocolVersion;
  await rpc('notifications/initialized',{},true);
  await rpc('tools/list',{});
  await new Promise(resolve=>setTimeout(resolve,200));
 }
}catch(e){errors.push(String(e.message));process.exitCode=1}
const sorted=samples.map(x=>x.ms).sort((a,b)=>a-b);const q=p=>sorted.length?sorted[Math.ceil(p*sorted.length)-1]:null;
const byOperation=Object.fromEntries([...new Set(samples.map(x=>x.method))].map(method=>{const a=samples.filter(x=>x.method===method).map(x=>x.ms).sort((a,b)=>a-b);const percentile=p=>a[Math.ceil(p*a.length)-1];return [method,{n:a.length,p50Ms:percentile(.5),p95Ms:percentile(.95),p99Ms:percentile(.99),maxMs:percentile(1)}]}));
console.log(JSON.stringify({byOperation,observedAt:new Date().toISOString(),region:process.env.PROBE_REGION||'unknown',sampleCount:samples.length,p50Ms:q(.5),p95Ms:q(.95),p99Ms:q(.99),maxMs:q(1),samples,errors,security,scope:'single runner; JSON transport; repeated logical sessions may reuse TCP/TLS connections; not native client or uptime evidence'},null,2));
