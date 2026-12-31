# VOCE MCP V8 research — 2026-12-31
Status: tested locally, NOT deployed. No main Worker, route, SSL, assets, or registry changes. Zero additional cost.
Baseline: the live dedicated voce-mcp-public version ad369fa7-fd6f-42c5-99c6-0919e7fa5521, 100% deployment 5dd82d2f-d604-440f-ae60-4463232a444d, retrieved via Cloudflare API. Apply discovery-split.patch only to the matching V7 module in an offline copy. Other V7 modules and asset manifest are unchanged. No deployment workflow is created.

## Independent position
BOTERNITY https://boternity.com/mcp-index/server?name=io.github.voceassociation%2Fvoce-research observed 2026-12-31: 184/49,026 healthy, 100/100, 136 ms, 9 healthy checks as of 2026-12-29 21:23 UTC. JSON gives availability 1.0; UI does not display 30-day availability until ten checks. No claim that display threshold itself causes rank degradation. Top 10 threshold observed 68 ms, dynamic. Actual 65 ms target is NOT met.
Cloudflare settings read: TLS 1.3 zrt, HTTP/2 on, HTTP/3 on, 0RTT on, min TLS 1.2, strict SSL. These are zone-wide; preserved. No evidence BOTERNITY uses HTTP/3 or 0RTT.
Regional patterns: Tencent https://edgeone.ai/document/53372 edge-only lightweight logic; Alibaba https://www.alibabacloud.com/help/en/edge-security-acceleration/esa/user-guide/protocol-optimization HTTP/2/QUIC; NAVER https://guide.ncloud-docs.com/docs/en/globaledge-overview protocol support/edge placement; Tata https://www.tatacommunications.com/media-entertainment/content-delivery-network local edge delivery. Original VOCE adaptation, no third-party code copied.

## Measured local results
Node 24.24.0. 322 exact status/body/header comparisons with fixture ASSETS returning 404, including fixed multilingual queries, allowed and unauthorized origins, valid/malformed protocol calls, and strict route handling. Real corpus fallback not validated in this run. 38 fresh Node processes per variant per workload, alternating order. Cold import+first initialize p50 13.05 -> 10.61 ms (-18.7%), p95 27.01 -> 20.57 ms (-23.8%); cold fixed-topic search p50 17.49 -> 17.50 ms, p95 45.19 -> 39.11 ms. Absolute timing noisy; does not measure workerd, TCP, TLS, DNS or network. Static MCP module 21,959 -> 8,227 bytes (-62.5%). Tool runtime is lazy-loaded only after valid tools/call. Runtime, assets, ranking semantics and protocol are otherwise retained.

## Gate
Do not deploy based on Node timing alone. Need matching assets and workerd preview verification, full real corpus paired regression, and clean regional HTTPS cold/reused measurements with stage timing and equivalent POST payload. Preserve exact /mcp route and intact main Worker. No simulated BOTERNITY scan, no new paid service, no artificial ranking manipulation.

## Reproduction scripts
Save the following two blocks at sibling paths of live-v7 and candidate-v8 directories populated with the matching source modules.
```js
import assert from 'node:assert/strict';
import v7 from './live-v7/public-only-entry.mjs';
import v8 from './candidate-v8/public-only-entry.mjs';
const env={ASSETS:{fetch:async()=>new Response('',{status:404})}};
const calls=[
{method:'initialize',params:{protocolVersion:'2025-06-18'}},
{method:'initialize',params:{protocolVersion:'2025-11-25'}},
{method:'initialize',params:{protocolVersion:'unknown'}},
{method:'initialize',params:{}},{method:'ping'},{method:'tools/list'},{method:'unknown'},
{method:'tools/call',params:{name:'search',arguments:{query:'agent identity'}}},
{method:'tools/call',params:{name:'search',arguments:{query:'智能体身份'}}},
{method:'tools/call',params:{name:'search',arguments:{query:'에이전트 신원'}}},
{method:'tools/call',params:{name:'search',arguments:{query:'एजेंट पहचान'}}},
{method:'tools/call',params:{name:'fetch',arguments:{id:'topic:atlas'}}},
{method:'tools/call',params:{name:'fetch',arguments:{id:'invalid'}}},
{method:'tools/call',params:{name:'search',arguments:{query:'xyz holdout'}}},
{method:'tools/call',params:{name:'search',arguments:{query:'a'}}},
{method:'tools/call',params:{name:'bad',arguments:{}}},
{method:'tools/call',params:{}}
];
const input=[];
for(const id of [0,1,'abc','"test\\','',-1])for(const c of calls) for(const origin of [undefined,'https://claude.ai','https://evil.example']) input.push({body:JSON.stringify({jsonrpc:'2.0',id,...c}),origin});
input.push({body:'{"jsonrpc":"2.0","method":"notifications/initialized"}'},{body:'{'},{body:'x'.repeat(8200)},{body:'null'},{body:'[]'},{body:JSON.stringify({jsonrpc:'2.0',method:'ping',id:null})});
for(const method of ['GET','OPTIONS','DELETE'])input.push({method});
for(const path of ['/mcp/','/api/mcp','/private','/data/mcp-public-index.json'])input.push({path,body:JSON.stringify({jsonrpc:'2.0',method:'ping',id:1})});
input.push({body:'{}',ctype:'text/plain'},{body:'{}',accept:'text/html'},{body:'{}',version:'unsupported'});
const make=(x)=>{const h={'content-type':x.ctype??'application/json',accept:x.accept??'application/json'};if(x.origin)h.origin=x.origin;if(x.version)h['mcp-protocol-version']=x.version;return new Request('https://voce.life'+(x.path??'/mcp'),{method:x.method??'POST',headers:h,body:x.body})};
const packet=async(v,x)=>{const r=await v.fetch(make(x),env);return [r.status,[...r.headers],await r.text()]};
for(const x of input)assert.deepEqual(await packet(v7,x),await packet(v8,x),JSON.stringify(x));
console.log(input.length+' exact matches (status, headers, body); no production writes');


```
```js

import {performance} from 'node:perf_hooks';
import {execFileSync} from 'node:child_process';
const mode=process.argv[2];
if (mode==='child') {
 const v=process.argv[3], action=process.argv[4];
 const body=action==='search'?{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search',arguments:{query:'agent identity'}}}:{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18'}};
 const req=new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify(body)});
 new Response(''); const start=performance.now();
 const {default:w}=await import('./'+v+'/public-only-entry.mjs');
 const imported=performance.now();
 const r=await w.fetch(req,{ASSETS:{fetch:async()=>{throw Error('unexpected assets')}}}); const value=await r.json();
 if(r.status!==200||!value.result||value.result.isError)throw Error('bad response');
 console.log(JSON.stringify([imported-start,performance.now()-start]));
}else{
 const data={};
 for(const action of ['initialize','search']){
  const a={'live-v7':[],'candidate-v8':[]}; 
  for(let i=0;i<38;i++)for(const v of (i%2?['candidate-v8','live-v7']:['live-v7','candidate-v8']))a[v].push(JSON.parse(execFileSync(process.execPath,[new URL(import.meta.url).pathname,'child',v,action],{encoding:'utf8'})));
  const quantile=(x,p)=>[...x].sort((a,b)=>a-b)[Math.ceil(x.length*p)-1];
  data[action]=Object.fromEntries(Object.entries(a).map(([v,rows])=>[v,{n:rows.length,importP50:quantile(rows.map(a=>a[0]),.5),totalP50:quantile(rows.map(a=>a[1]),.5),totalP95:quantile(rows.map(a=>a[1]),.95)}]));
 }
 console.log(JSON.stringify(data,null,2))
}

```
