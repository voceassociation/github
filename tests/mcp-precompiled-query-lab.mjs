// Research-only: no network, Cloudflare API, credentials or deployment.
// Usage: node tests/mcp-precompiled-query-lab.mjs from repository root.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const root=process.cwd(), dir=await mkdtemp(join(tmpdir(),'voce-hot-lab-'));
const source=await readFile(join(root,'voce-public-mcp.mjs'),'utf8');
const vocabulary=await readFile(join(root,'voce-search-vocabulary.mjs'));
const bytes=await readFile(join(root,'data/mcp-public-index.json'));
const digest=createHash('sha256').update(bytes).digest('hex');
const queries=['agent identity','agent permissions','ai governance','post quantum cryptography','quantum computing','hybrid cpu gpu qpu','open benchmark','intelligence api','scientific publications','medical research','education courses','intellectual capital','oncology','genomics','rehabilitation robotics','cognition','post saas mcp','retinal screening','mammographie dxa','esoscheletri','oncologie'];
const other=['AI governance',' oncology ','governance and health','印度','安全','oncologie clinique','nonmatching xyz123','quantum','agent','__proto__','constructor','toString'];
const request=q=>new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:'a"b',method:'tools/call',params:{name:'search',arguments:{query:q}}})});
const snap=async r=>({status:r.status,headers:[...r.headers],body:await r.text()});
const url=(name,i='')=>pathToFileURL(join(dir,name)).href+i;
let reads=0;
const env={ASSETS:{fetch:async r=>{assert.equal(new URL(r.url).pathname,'/data/mcp-public-index.json');reads++;return new Response(bytes)}}};
try{
 await writeFile(join(dir,'baseline.mjs'),source);
 await writeFile(join(dir,'voce-search-vocabulary.mjs'),vocabulary);
 const base=await import(url('baseline.mjs'));
 const hot=Object.create(null);
 for(const q of queries){
  const r=await base.handlePublicMcp(request(q),env);
  const j=await r.json();assert.equal(r.status,200);assert.ok(!j.result.isError);
  hot[q]=j.result.structuredContent.results;
 }
 // Only exact allowlisted strings. Rebuild from baseline, NOT candidate on every new corpus.
 const generated='export const INDEX_SHA256='+JSON.stringify(digest)+';\nexport const HOT_SEARCH='+JSON.stringify(hot)+';\n';
 await writeFile(join(dir,'hot-search.generated.mjs'),generated);
 const anchor="const records=await getIndex(env);\n     if(p.name==='search')return ok(result({results:searchRecords(records,a.query)}));";
 assert.equal(source.split(anchor).length,2,'review source drift manually');
 const candidate="import {HOT_SEARCH} from './hot-search.generated.mjs';\n"+source.replace(anchor,"if(p.name==='search'&&own(HOT_SEARCH,a.query))return ok(result({results:HOT_SEARCH[a.query]}));\n     "+anchor);
 await writeFile(join(dir,'candidate.mjs'),candidate);
 const neu=await import(url('candidate.mjs'));
 for(const q of queries){const a=await snap(await base.handlePublicMcp(request(q),env)),n=reads;assert.deepEqual(await snap(await neu.handlePublicMcp(request(q),env)),a,q);assert.equal(reads,n);}
 for(const q of other)assert.deepEqual(await snap(await neu.handlePublicMcp(request(q),env)),await snap(await base.handlePublicMcp(request(q),env)),q);
 const result={baseline:[],candidate:[]},total={baseline:[],candidate:[]}, counts={baseline:0,candidate:0};
 for(let i=0;i<42;i++)for(const kind of i%2===0?['baseline','candidate']:['candidate','baseline']){
  const t0=performance.now();const mod=await import(url(kind+'.mjs','?i='+i));const start=performance.now();
  const e={ASSETS:{fetch:async()=>{counts[kind]++;return new Response(bytes)}}};
  const r=await mod.handlePublicMcp(request(queries[i%queries.length]),e);await r.arrayBuffer();
  result[kind].push(performance.now()-start);total[kind].push(performance.now()-t0);
 }
 const stats=a=>{a.sort((a,b)=>a-b);return {p50:a[Math.ceil(a.length*.5)-1],p95:a[Math.ceil(a.length*.95)-1]}};
 console.log(JSON.stringify({mode:'research local Node; not Workerd, not HTTPS/TLS',digest,records:JSON.parse(bytes).records.length,generatedBytes:Buffer.byteLength(generated),parity:queries.length+other.length,n:42,handler:{baseline:stats(result.baseline),candidate:stats(result.candidate)},importAndHandler:{baseline:stats(total.baseline),candidate:stats(total.candidate)},assetReads:counts},null,2));
}finally{await rm(dir,{recursive:true,force:true});}
