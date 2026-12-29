// Compile public-only dedicated Worker, never deploy or mutate repository inputs.
// node scripts/build-mcp-dedicated-v6.mjs <checkout> <new-output-dir>
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [sourceDir,outputDir]=process.argv.slice(2).map(x=>resolve(x));
assert(sourceDir&&outputDir&&sourceDir!==outputDir);
const from=await readFile(join(sourceDir,'voce-public-mcp.mjs'),'utf8');
const vocab=await readFile(join(sourceDir,'voce-search-vocabulary.mjs'));
const index=await readFile(join(sourceDir,'data/mcp-public-index.json'));
const digest=b=>createHash('sha256').update(b).digest('hex');
const sha=digest(index);
const data=JSON.parse(index);
assert(data.schema===1&&Array.isArray(data.records)&&data.records.length<=15000);
assert.equal(new Set(data.records.map(x=>x.id)).size,data.records.length);
const fixedQueries=['audit','research','hybrid computing','agent identity','agent permissions','ai governance','post quantum cryptography','quantum computing','hybrid cpu gpu qpu','open benchmark','intelligence api','scientific publications','medical research','education courses','intellectual capital','oncology','genomics','rehabilitation robotics','cognition','post saas mcp','retinal screening','mammographie dxa','esoscheletri','oncologie'];
const anchor="const records=await getIndex(env);\n     if(p.name==='search')return ok(result({results:searchRecords(records,a.query)}));";
assert.equal(from.split(anchor).length,2,'source changed; review required');
assert(!from.includes('hot-search.generated'),'must use pristine reviewed main source');
await mkdir(outputDir);await mkdir(join(outputDir,'assets','data'),{recursive:true});
await writeFile(join(outputDir,'voce-search-vocabulary.mjs'),vocab);
await writeFile(join(outputDir,'baseline.mjs'),from+'\nexport const canonicalSearchKey=q=>words(indexedQuery(q)).join(" " );\n');
const base=await import(pathToFileURL(join(outputDir,'baseline.mjs')).href);
const env={ASSETS:{fetch:async r=>{assert.equal(new URL(r.url).pathname,'/data/mcp-public-index.json');return new Response(index)}}};
const request=q=>new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:'a"b',method:'tools/call',params:{name:'search',arguments:{query:q}}})});
const hot=Object.create(null);
const hotFetch=Object.create(null);
const fetchRequest=id=>new Request("https://voce.life/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:"a\"b",method:"tools/call",params:{name:"fetch",arguments:{id}}})});
const topicQueries=data.records.filter(x=>x.kind==='topic-overview'&&typeof x.title==='string'&&typeof x.id==='string'&&/^topic:[a-z0-9-]+$/.test(x.id)).flatMap(x=>[x.title,x.id.slice(6).replace(/-/g,' ')]).filter(x=>x.trim().length>=2&&x.length<=240);
assert(topicQueries.length<=128,'public topic budget exceeded');
const queries=[...new Map([...fixedQueries,...topicQueries].map(q=>[base.canonicalSearchKey(q),q])).values()].filter(q=>base.canonicalSearchKey(q));
for(const q of queries){
 const response=await base.handlePublicMcp(request(q),env);const j=await response.json();
 assert.equal(response.status,200);assert(!j.result.isError);assert(Array.isArray(j.result.structuredContent.results));
 const key=base.canonicalSearchKey(q);assert(key&&!Object.hasOwn(hot,key));hot[key]=JSON.stringify(j.result);
}
// Precompile only the fixed public topic overviews, not arbitrary archive records.
const fetchIds=data.records.filter(x=>x.kind==='topic-overview'&&/^topic:[a-z0-9-]+$/.test(x.id)).map(x=>x.id);
assert(fetchIds.length<=64,'topic fetch budget exceeded');
for(const id of fetchIds){
 const response=await base.handlePublicMcp(fetchRequest(id),env);const j=await response.json();
 assert.equal(response.status,200);assert(!j.result.isError);assert.equal(j.result.structuredContent.id,id);
 hotFetch[id]=JSON.stringify(j.result);
}
const fetchGenerated='// Generated public topic overview responses; exact index version.\nexport const INDEX_SHA256='+JSON.stringify(sha)+';\nexport const HOT_FETCH='+JSON.stringify(hotFetch)+';\n';
assert(Buffer.byteLength(fetchGenerated)<=524288,'hot topic fetch byte budget exceeded');
const generated='// Generated from exact validated index; rebuild together with assets on every update.\nexport const INDEX_SHA256='+JSON.stringify(sha)+';\nexport const HOT_SEARCH='+JSON.stringify(hot)+';\n';
// Cache only parsed public records, never cross-request I/O promises. Asset sets are version-bound.
const oldCache=from.slice(from.indexOf('let indexCache=null;'),from.indexOf('const result=x=>'));
assert(oldCache.startsWith('let indexCache=null;')&&oldCache.includes('indexCache.expires>Date.now()')&&oldCache.includes('indexCache.promise'),'cache implementation drift');
const validation=oldCache.slice(oldCache.indexOf('   const r=await'),oldCache.indexOf(' })();')).replace('return d.records.filter','const records=d.records.filter');
const newCache="const resolvedIndexes=new WeakMap();\nasync function getIndex(env){\n const binding=env.ASSETS;\n const cached=resolvedIndexes.get(binding);if(cached)return cached;\n"+validation+"\n resolvedIndexes.set(binding,records);return records;\n}\n";
// Partition only the public, baseline-validated records; keywords are not used by fetch.
const SHARDS=32;
const bucketFor=id=>{let hash=2166136261;for(let i=0;i<id.length;i++){hash^=id.charCodeAt(i);hash=Math.imul(hash,16777619);}return hash>>>27;};
const shardRecords=Array.from({length:SHARDS},()=>[]);
for(const x of data.records){
 const response=await base.handlePublicMcp(fetchRequest(x.id),env), j=await response.json();
 assert.equal(response.status,200);assert(!j.result.isError,'unvalidated index record '+x.id);
 assert.equal(j.result.structuredContent.id,x.id);
 shardRecords[bucketFor(x.id)].push({id:x.id,title:x.title,url:x.url,text:x.text,lang:x.lang,date:x.date,kind:x.kind,keywords:''});
}
const shardFiles=Object.fromEntries(shardRecords.map((records,i)=>['data/mcp-fetch-'+i+'.json',JSON.stringify({schema:1,indexSHA256:sha,shard:i,records})]));
assert(Object.values(shardFiles).every(v=>Buffer.byteLength(v)<=524288),'fetch shard byte budget exceeded');
const shardHashes=Object.values(shardFiles).map(digest);
const shardCode=`const FETCH_SHARD_DIGESTS=${JSON.stringify(shardHashes)};
const fetchBucket=${bucketFor.toString()};
const resolvedShards=new WeakMap();
async function fetchRecord(env,id){
 const binding=env.ASSETS, full=resolvedIndexes.get(binding);
 if(full)return findRecord(full,id);
 const n=fetchBucket(id);
 let shards=resolvedShards.get(binding);
 if(!shards){shards=new Map();resolvedShards.set(binding,shards);}
 if(shards.has(n))return shards.get(n).get(id);
 try{
  const response=await binding.fetch(new Request(BASE+'/data/mcp-fetch-'+n+'.json'));
  if(!response.ok)throw Error('Shard unavailable');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength>524288)throw Error('Shard too large');
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==FETCH_SHARD_DIGESTS[n])throw Error('Shard digest mismatch');
  const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(d.schema!==1||d.indexSHA256!==HOT_INDEX_SHA||d.shard!==n||!Array.isArray(d.records))throw Error('Invalid shard');
  const map=new Map();
  for(const x of d.records){
   if(!plain(x)||!idOK(x.id)||fetchBucket(x.id)!==n||map.has(x.id)||typeof x.title!=='string'||x.title.length>360||!publicURL(x.url)||typeof x.text!=='string'||x.text.length>1500||(x.kind!=='archive-citation'&&x.kind!=='topic-overview'))throw Error('Invalid shard record');
   map.set(x.id,x);
  }
  shards.set(n,map);return map.get(id);
 }catch{return findRecord(await getIndex(env),id);}
}
`;
const baseCode=from.replace(oldCache,newCache+shardCode);

const code0="const HOT_FETCH_IDS=new Set("+JSON.stringify(fetchIds)+");\nconst HOT_KEYS=new Set("+JSON.stringify(Object.keys(hot))+");\nconst HOT_INDEX_SHA="+JSON.stringify(sha)+";\n"+baseCode.replace(anchor,"if(p.name==='search'){\n       const key=words(indexedQuery(a.query)).join(' ');\n       if(HOT_KEYS.has(key)){\n         const {HOT_SEARCH,INDEX_SHA256}=await import('./hot-search.generated.mjs');\n         if(INDEX_SHA256===HOT_INDEX_SHA&&own(HOT_SEARCH,key))return discovery(HOT_SEARCH[key]);\n       }\n     }\n     if(p.name==='fetch'&&HOT_FETCH_IDS.has(a.id)){\n       const {HOT_FETCH,INDEX_SHA256}=await import('./hot-fetch.generated.mjs');\n       if(INDEX_SHA256===HOT_INDEX_SHA&&own(HOT_FETCH,a.id))return discovery(HOT_FETCH[a.id]);\n     }\n     "+anchor);
const oldFetch="const records=await getIndex(env);\n     if(p.name==='search')return ok(result({results:searchRecords(records,a.query)}));\n     const x=findRecord(records,a.id);";
assert.equal(code0.split(oldFetch).length,2,'fetch anchor changed');
const code=code0.replace(oldFetch,"if(p.name==='search')return ok(result({results:searchRecords(await getIndex(env),a.query)}));\n     const x=await fetchRecord(env,a.id);");
const entry=`import {handlePublicMcp} from './voce-public-mcp.mjs';
const PATH=/^\\/(?:api\\/)?mcp\\/*$/;
export default {async fetch(request,env){if(!PATH.test(new URL(request.url).pathname))return new Response(null,{status:404,headers:{"cache-control":"no-store","x-content-type-options":"nosniff","x-robots-tag":"noindex"}});return handlePublicMcp(request,{ASSETS:env.ASSETS});}};
`;
const files={'public-only-entry.mjs':entry,'voce-public-mcp.mjs':code,'hot-search.generated.mjs':generated,'hot-fetch.generated.mjs':fetchGenerated,'voce-search-vocabulary.mjs':vocab};
for(const [name,value] of Object.entries(files))await writeFile(join(outputDir,name),value);
await writeFile(join(outputDir,'assets/data/mcp-public-index.json'),index);
for(const [path,body] of Object.entries(shardFiles))await writeFile(join(outputDir,'assets',path),body);
const cand=await import(pathToFileURL(join(outputDir,'voce-public-mcp.mjs')).href);
let reads=0; const e={ASSETS:{fetch:async()=>{reads++;return new Response(index)}}};
const aliases=['AI governance',' oncology ','AGENT IDENTITY','agent identity identity','agent and identity','ＡＩ governance','智能体身份','代理身份','एजेंट की पहचान','هوية الوكيل','エージェントの識別','에이전트 신원','人工智能治理','人工智慧治理','कृत्रिम बुद्धिमत्ता का शासन','حوكمة الذكاء الاصطناعي','后量子密码','後量子密碼','ポスト量子','耐量子暗号','量子计算','量子コンピューティング','गवर्नेंस','肿瘤学','腫瘍学','종양학','ऑन्कोलॉजी','علم الأورام','教育课程','教育講座','الدورات التعليمية','混合计算','हाइब्रिड कंप्यूटिंग','研究','审计','تدقيق'];
const fallback=['governance and health','印度','安全','oncologie clinique','nonmatching xyz123','quantum','agent','__proto__','constructor','toString'];
let hotChecks=0,parity=0;
const snap=async r=>({status:r.status,headers:[...r.headers],body:await r.text()});
for(const q of [...queries,...aliases,...fallback]){
 const a=await snap(await base.handlePublicMcp(request(q),env));const n=reads;const b=await snap(await cand.handlePublicMcp(request(q),e));
 assert.deepEqual(b,a,q);parity++;
 if(Object.hasOwn(hot,base.canonicalSearchKey(q))){assert.equal(reads,n,'hot path accessed assets: '+q);hotChecks++;}
}
let fetchParity=0;
for(const id of [...fetchIds,...data.records.filter(x=>x.kind==='archive-citation').slice(0,100).map(x=>x.id),'topic:not-exist','constructor']){
 const a=await snap(await base.handlePublicMcp(fetchRequest(id),env));const n=reads;
 const b=await snap(await cand.handlePublicMcp(fetchRequest(id),e));assert.deepEqual(b,a,id);fetchParity++;
 if(Object.hasOwn(hotFetch,id))assert.equal(reads,n,'topic fetch accessed assets');
}
const empty={ASSETS:{fetch:async()=>{throw Error('must not read assets for hot fetch')}}};
for(const id of fetchIds)assert(!(await (await cand.handlePublicMcp(fetchRequest(id),empty)).json()).result.isError);
// Every archive fetch with a fresh binding uses only its own verified shard.
let shardChecks=0,shardReads=0;
for(const id of data.records.filter(x=>x.kind==='archive-citation').map(x=>x.id)){
 const n=bucketFor(id), path='/data/mcp-fetch-'+n+'.json';
 const fresh={ASSETS:{fetch:async r=>{assert.equal(new URL(r.url).pathname,path);shardReads++;return new Response(shardFiles[path.slice(1)]);}}};
 const a=await snap(await base.handlePublicMcp(fetchRequest(id),env));
 const b=await snap(await cand.handlePublicMcp(fetchRequest(id),fresh));assert.deepEqual(b,a,id);shardChecks++;
}
assert.equal(shardChecks,shardReads);
const archiveId=data.records.find(x=>x.kind==='archive-citation').id;
const realShard='data/mcp-fetch-'+bucketFor(archiveId)+'.json';
for(const bad of [new Response('bad'),new Response(null,{status:404}),new Response(shardFiles[realShard].replace('"schema":1','"schema":0'))]){
 let attempts=0;
 const broken={ASSETS:{fetch:async r=>{attempts++;return new URL(r.url).pathname==='/'+realShard?bad:new Response(index);}}};
 assert.deepEqual(await snap(await cand.handlePublicMcp(fetchRequest(archiveId),broken)),await snap(await base.handlePublicMcp(fetchRequest(archiveId),env)));
 assert.equal(attempts,2);
}
let shardWarmReads=0;
const shardWarm={ASSETS:{fetch:async r=>{shardWarmReads++;assert.equal(new URL(r.url).pathname,'/'+realShard);return new Response(shardFiles[realShard]);}}};
for(let i=0;i<2;i++)assert(!(await (await cand.handlePublicMcp(fetchRequest(archiveId),shardWarm)).json()).result.isError);
assert.equal(shardWarmReads,1);
const originalNow=Date.now;
let tick=originalNow();
Date.now=()=>tick;
try{
 const n=reads;
 await cand.handlePublicMcp(request('nonmatching xyz123'),e);
 tick+=61001;
 await cand.handlePublicMcp(request('nonmatching xyz123'),e);
 assert.equal(reads,n,'immutable resolved index must not refetch after 60s');
}finally{Date.now=originalNow}
let attempts=0;
const flaky={ASSETS:{fetch:async()=>{attempts++;if(attempts===1)throw Error('temporary');return new Response(index)}}};
const fail=await (await cand.handlePublicMcp(request('nonmatching xyz123'),flaky)).json();assert.equal(fail.result.isError,true);
const recover=await (await cand.handlePublicMcp(request('nonmatching xyz123'),flaky)).json();assert(!recover.result.isError);assert.equal(attempts,2);
let concurrentReads=0;let release;
const gate=new Promise(r=>release=r);
const simultaneous={ASSETS:{fetch:async()=>{concurrentReads++;await gate;return new Response(index)}}};
const p1=cand.handlePublicMcp(request('nonmatching xyz123'),simultaneous);
const p2=cand.handlePublicMcp(request('quantum network security'),simultaneous);
await new Promise(r=>setTimeout(r,10));assert.equal(concurrentReads,2,'no shared in-flight I/O');release();await Promise.all([p1,p2]);
console.log(JSON.stringify({parity,hotChecks,fetchParity,shardChecks,shardReads,shardFallbackChecks:3,hotFetchChecks:fetchIds.length,cacheChecks:3,concurrentReads}));
const manifest={indexSHA256:sha,indexBytes:index.length,records:data.records.length,mainSourceSHA256:digest(from),moduleSHA256:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,digest(v)])),assets:Object.fromEntries([["data/mcp-public-index.json",index],...Object.entries(shardFiles)].map(([path,body])=>[path,{sha256:digest(body),bytes:Buffer.byteLength(body)}])),hotQueries:Object.keys(hot).length,hotFetchIds:fetchIds.length,generatedFetchBytes:Buffer.byteLength(fetchGenerated),generatedBytes:Buffer.byteLength(generated)};
await writeFile(join(outputDir,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest));
