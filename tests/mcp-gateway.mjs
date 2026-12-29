import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {handlePublicMcp} from '../voce-public-mcp.mjs';
const index=JSON.parse(await readFile(new URL('../data/mcp-public-index.json',import.meta.url),'utf8'));
for(const [id,url] of [['topic:private-test','https://voce.life/art/vault'],['topic:external-test','https://evil.example/compute'],['topic:fragment-test','https://voce.life/intellectual-capital#private'],['topic:query-test','https://voce.life/compute?token=test']]){
 index.records.push({id,url,title:'Forbidden',text:'Forbidden',keywords:'forbidden',kind:'topic-overview'});
}

let reads=0;
const env={ASSETS:{fetch:async r=>{assert.equal(r.url,'https://voce.life/data/mcp-public-index.json');assert.equal(r.headers.has('authorization'),false);reads++;return Response.json(index)}}};
const url='https://voce.life/mcp', H={'content-type':'application/json','accept':'application/json, text/event-stream'};
const rpc=async(method,params,id=1,headers={})=>handlePublicMcp(new Request(url,{method:'POST',headers:{...H,...headers},body:JSON.stringify({jsonrpc:'2.0',id,method,params})}),env);
let r=await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});assert.equal(r.status,200);assert.equal((await r.json()).result.protocolVersion,'2025-11-25');
r=await rpc('tools/list',{});const tools=(await r.json()).result.tools;assert.deepEqual(tools.map(t=>t.name),['search','fetch']);assert(tools.every(t=>t.outputSchema&&t.annotations.readOnlyHint===true&&t.annotations.destructiveHint===false&&t.annotations.idempotentHint===true&&t.annotations.openWorldHint===false));
assert.match(r.headers.get('strict-transport-security'),/^max-age=31536000$/);
for(const tool of tools){
 const key=tool.name==='search'?'query':'id', schema=tool.inputSchema;
 assert.deepEqual(schema.required,[key]);assert.equal(schema.additionalProperties,false);
 assert(schema.properties[key].description.length>15);
 assert(schema.examples.length>0);assert.equal(schema.examples[0][key],schema.properties[key].examples[0]);
}

// BOTERNITY discovery budget. Never share an ID, CORS origin or index read.
for(const [id,origin,protocolVersion] of [[0,'https://chatgpt.com','2025-06-18'],['a"b\\c','https://claude.ai','2025-03-26'],['新','https://voce.life','future']]){
 for(const method of ['initialize','tools/list']){
  const response=await rpc(method,{protocolVersion},id,{origin});
  assert.equal(response.headers.get('access-control-allow-origin'),origin);
  const body=await response.text(), message=JSON.parse(body);
  assert.equal(message.id,id);
  if(method==='initialize')assert.equal(message.result.protocolVersion,protocolVersion==='future'?'2025-11-25':protocolVersion);
  else {assert.deepEqual(message.result.tools,tools);assert(Buffer.byteLength(body)<=2048);}
 }
}
assert.equal(reads,0);
const plainHttp=await handlePublicMcp(new Request('http://127.0.0.1/mcp'),env);assert.equal(plainHttp.headers.has('strict-transport-security'),false);
const preflight=await handlePublicMcp(new Request(url,{method:'OPTIONS',headers:{origin:'https://chatgpt.com'}}),env);assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),'https://chatgpt.com');assert.match(preflight.headers.get('strict-transport-security'),/^max-age=31536000$/);
const search=async q=>(await (await rpc('tools/call',{name:'search',arguments:{query:q}})).json()).result.structuredContent.results;
for(const q of ['mammographie DXA','post-saas MCP','cognition','oncologie','esoscheletri','retinal screening']){const hits=await search(q);assert(hits.length>0&&hits.length<=8,q);assert(hits.every(x=>x.url.startsWith('https://voce.life/')));console.log('PASS search:',q,hits[0].title)}
for(const q of ['एआई एजेंट की पहचान','智能体身份','هوية وكيل الذكاء الاصطناعي']){
 const translated=await search(q);
 assert.deepEqual(translated,await search('agent identity'),q);
 assert.equal(translated[0].url,'https://voce.life/agent-conformance');
}
// Strategic branch discovery and public-only citation resolution.
for(const [q,id] of [["hybrid CPU GPU QPU","topic:compute"],["open benchmark","topic:compute-benchmark"],["quantum computing QPU","topic:quantum"],["post-quantum cryptography","topic:post-quantum"],["intelligence API","topic:intelligence"],["academy course catalogue","topic:academy-courses"],["scientific publications","topic:scientific-publications"],["media editorial intellectual assets","topic:media-capital"],["international scientific industrial networks","topic:industrial-networks"],["intellectual capital","topic:capital"],["medical scientific research","topic:health-research"],["education knowledge learning assets","topic:education-capital"]]){
 const hits=await search(q);assert(hits.some(x=>x.id===id),q+' missing '+id);
 const fetched=(await (await rpc('tools/call',{name:'fetch',arguments:{id}})).json()).result.structuredContent;
 assert.equal(fetched.id,id);assert.equal(fetched.url,hits.find(x=>x.id===id).url);assert.match(fetched.metadata.rights,/CORPUS_RIGHTS/);
}
for(const [q,id] of [['cryptographie post-quantique','topic:post-quantum'],['crittografia post-quantistica','topic:post-quantum'],['calcul hybride CPU GPU QPU','topic:compute'],['calcolo ibrido CPU GPU QPU','topic:compute']]){
 assert((await search(q)).some(x=>x.id===id),q);
}
for(const [q,canonical] of [['后量子密码学','post-quantum cryptography'],['التشفير ما بعد الكم','post-quantum cryptography'],['क्वांटम कंप्यूटिंग','quantum computing'],['知识资本','intellectual capital'],['科学出版物','scientific publications']]){
 assert.deepEqual(await search(q),await search(canonical),q);
}

const exampleHits=await search(tools[0].inputSchema.examples[0].query);assert(exampleHits.length>0);
const exampleFetch=await (await rpc('tools/call',{name:'fetch',arguments:tools[1].inputSchema.examples[0]})).json();assert.equal(exampleFetch.result.structuredContent.id,'topic:atlas');assert.equal(exampleFetch.result.structuredContent.url,'https://voce.life/atlas');
const hits=await search('mammographie DXA');
r=await rpc('tools/call',{name:'fetch',arguments:{id:hits[0].id}});const result=(await r.json()).result;assert.equal(result.structuredContent.id,hits[0].id);assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);assert.match(result.structuredContent.metadata.rights,/CORPUS_RIGHTS/);
for(const id of ['https://evil.example/x','../art/vault','topic:nonexistent','__proto__','topic:private-test','topic:external-test','topic:fragment-test','topic:query-test']){const p=await (await rpc('tools/call',{name:'fetch',arguments:{id}})).json();assert.equal(p.result.isError,true)}
const unknown=await (await rpc('tools/call',{name:'write',arguments:{}})).json();assert.equal(unknown.error.code,-32602);
for(const args of [{query:''},{query:'  '},{query:'x'.repeat(241)},{query:'agent identity',unexpected:true}]){const p=await (await rpc('tools/call',{name:'search',arguments:args})).json();assert.equal(p.result.isError,true)}
assert.equal((await rpc('ping',{},1,{origin:'https://evil.example'})).status,403);
assert.equal((await rpc('ping',{},1,{'mcp-protocol-version':'invalid'})).status,400);
assert.equal((await handlePublicMcp(new Request(url),env)).status,405);
assert.equal((await handlePublicMcp(new Request(url,{method:'POST',headers:H,body:'x'.repeat(9000)}),env)).status,413);
assert.equal((await handlePublicMcp(new Request(url,{method:'POST',headers:H,body:JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})}),env)).status,202);
assert.equal(reads,1);assert(index.records.filter(x=>x.kind==='archive-citation').length>1000);
console.log('PASS protocol, bounded public citations, security and cache tests; index records:',index.records.length);

// Fixed public-topic cache: aliases, fresh request IDs and origins stay independent;
// expiry and a different binding must not reuse the previous validated snapshot.
const cacheTopic={id:'topic:cache-test',title:'Agent identity A',url:'https://voce.life/agents',
  text:'Public overview A',keywords:'agent identity',kind:'topic-overview'};
let cacheSnapshot={schema:1,records:[cacheTopic]}, cacheReads=0;
const isolated={ASSETS:{fetch:async()=>{cacheReads++;return Response.json(cacheSnapshot)}}};
const cached=async (binding,query,id,origin='https://chatgpt.com')=>{
  const response=await handlePublicMcp(new Request(url,{method:'POST',headers:{...H,origin},
    body:JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name:'search',arguments:{query}}})}),binding);
  assert.equal(response.headers.get('access-control-allow-origin'),origin);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const message=await response.json();assert.equal(message.id,id);
  return message.result.structuredContent.results;
};
const originalNow=Date.now;
try{
  const now=originalNow();Date.now=()=>now;
  const first=await cached(isolated,'agent identity',31);
  assert.equal(first[0].title,'Agent identity A');
  assert.deepEqual(await cached(isolated,'智能体身份',32,'https://claude.ai'),first);
  assert.equal(cacheReads,1);
  cacheSnapshot={schema:1,records:[{...cacheTopic,title:'Agent identity B'}]};
  Date.now=()=>now+60001;
  assert.equal((await cached(isolated,'agent identity',33))[0].title,'Agent identity B');
  assert.equal(cacheReads,2);
  const other={ASSETS:{fetch:async()=>Response.json({schema:1,records:[]})}};
  assert.deepEqual(await cached(other,'agent identity',34),[]);
  assert.equal((await cached(isolated,'agent identity',35))[0].title,'Agent identity B');
  assert.equal(cacheReads,3);
  assert.deepEqual(await cached(isolated,'nonexistent uncached token',36),[]);
}finally{Date.now=originalNow;}
console.log('PASS fixed public-topic cache: alias, origin/ID privacy, expiry, binding isolation');

// Every fixed topic is exercised, not only the examples in the benchmark.
// A test-only getter observes scans without introducing production telemetry.
const fixedTopics=['agent identity','agent permissions','ai governance','post quantum cryptography',
 'quantum computing','hybrid cpu gpu qpu','open benchmark','intelligence api',
 'scientific publications','medical research','education courses','intellectual capital',
 'oncology','genomics','rehabilitation robotics','cognition','post saas mcp',
 'retinal screening','mammographie dxa','esoscheletri','oncologie'];
let keywordReads=0;
const keywordRecord={...cacheTopic,get keywords(){keywordReads++;return fixedTopics.join(' ');}};
const matrixEnv={ASSETS:{fetch:async()=>({ok:true,json:async()=>({schema:1,records:[keywordRecord]})})}};
for(const [i,q] of fixedTopics.entries()){
  const before=keywordReads;
  const first=await cached(matrixEnv,q,100+i);
  assert(keywordReads>before,'first search should scan: '+q);
  assert.equal(first[0].id,cacheTopic.id);
  const after=keywordReads;
  assert.deepEqual(await cached(matrixEnv,q,200+i,'https://claude.ai'),first);
  assert.equal(keywordReads,after,'warm fixed signature should not scan: '+q);
}
await cached(matrixEnv,'unlisted synthetic words',301);
const afterUnlisted=keywordReads;
await cached(matrixEnv,'unlisted synthetic words',302);
assert(keywordReads>afterUnlisted,'arbitrary query must not be retained in cache');
console.log('PASS all 21 fixed topic signatures and uncached arbitrary query');
