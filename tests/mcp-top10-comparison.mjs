import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
if(!process.argv[2])throw Error('Usage: node tests/mcp-top10-comparison.mjs BASELINE_MCP_FILE [INDEX_JSON]');
const {handlePublicMcp:baseline}=await import(pathToFileURL(resolve(process.argv[2])).href);
const {handlePublicMcp:candidate}=await import(new URL('../voce-public-mcp.mjs',import.meta.url).href);
const terms=['quantum','research','oncology','agent','audit','identity','policy','education','clinical','genomics','compute','security','philosophy','science','law','governance','robotics','public','media','culture','rehabilitation','capital','business','health'];
let state=27;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32};
const choose=n=>Array.from({length:n},()=>terms[Math.floor(rand()*terms.length)]);
const records=process.argv[3]?JSON.parse(await readFile(process.argv[3],'utf8')).records:Array.from({length:15000},(_,i)=>({id:'archive:'+String(i).padStart(5,'0'),url:'https://voce.life/archive/2026/01/01/citation-'+(i%11573),title:choose(2+Math.floor(rand()*4)).join(' '),keywords:choose(3+Math.floor(rand()*14)).join(' '),kind:i%23===0?'topic-overview':'archive-citation',date:'2026-01-'+String(1+i%28).padStart(2,'0'),text:'Synthetic public research record'}));
const env={ASSETS:{fetch:async()=>Response.json({schema:1,records})}};
const queries=['research','quantum','agent identity','health education','audit security governance','health science public culture','notfound','quantum compute governance audit law media','智能体身份','هوية وكيل الذكاء الاصطناعي','एआई एजेंट की पहचान','後量子密碼學','café recherche','ＡＩ governance',...Array.from({length:46},(_,i)=>choose(1+i%8).join(' '))];
async function call(fn,q,id=7){const req=new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name:'search',arguments:{query:q}}})});return (await fn(req,env)).json();}
for(const q of queries)assert.deepEqual(await call(candidate,q),await call(baseline,q),q);
const samples={baseline:[],candidate:[]};const sample=async(fn,key)=>{const a=[];for(const q of queries){const t=performance.now();await call(fn,q);a.push(performance.now()-t)}samples[key].push(...a);};
for(let i=0;i<8;i++){if(i%2){await sample(candidate,'candidate');await sample(baseline,'baseline')}else{await sample(baseline,'baseline');await sample(candidate,'candidate')}}
const stats=a=>{a.sort((x,y)=>x-y);const p=f=>a[Math.ceil(f*a.length)-1];return {n:a.length,p50:p(.5),p95:p(.95),p99:p(.99)}};
console.log(JSON.stringify({scope:'local Node, warm index, request+handler+parse; no network',records:records.length,corpus:process.argv[3]?'provided fixture':'synthetic',equivalence:queries.length,baseline:stats(samples.baseline),candidate:stats(samples.candidate)},null,2));
const discoverySamples={baseline:[],candidate:[]};
const origins=['https://voce.life','https://chatgpt.com','https://claude.ai',null,'https://unknown.example'];
const methods=['initialize','tools/list','ping'];
const operations=Array.from({length:1500},(_,i)=>({method:methods[i%3],origin:origins[i%5],id:i%5===0?'quoted\" id '+i:i,protocol:i%7===0?'future':'2025-11-25',secure:i%11!==0}));
const noAssets={ASSETS:{fetch(){throw Error('Discovery must not access assets')}}};
async function discover(fn,c){const h={'content-type':'application/json','accept':'application/json'};if(c.origin)h.origin=c.origin;
 const req=new Request((c.secure?'https':'http')+'://voce.life/mcp',{method:'POST',headers:h,body:JSON.stringify({jsonrpc:'2.0',id:c.id,method:c.method,params:{protocolVersion:c.protocol}})});
 const r=await fn(req,noAssets);return {status:r.status,headers:[...r.headers],body:await r.text()};}
for(const c of operations.slice(0,165))assert.deepEqual(await discover(candidate,c),await discover(baseline,c));
for(let round=0;round<4;round++){
 for(const [name,fn] of round%2?[['candidate',candidate],['baseline',baseline]]:[['baseline',baseline],['candidate',candidate]]){
  for(const c of operations){const t=performance.now();await discover(fn,c);discoverySamples[name].push(performance.now()-t)}
 }
}
console.log(JSON.stringify({scope:'local discovery request+handler+response text and headers; no network',equivalence:165,baseline:stats(discoverySamples.baseline),candidate:stats(discoverySamples.candidate)},null,2));
