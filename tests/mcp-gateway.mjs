import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {handlePublicMcp} from '../voce-public-mcp.mjs';
const index=JSON.parse(await readFile(new URL('../data/mcp-public-index.json',import.meta.url),'utf8'));
let reads=0;
const env={ASSETS:{fetch:async r=>{assert.equal(r.url,'https://voce.life/data/mcp-public-index.json');assert.equal(r.headers.has('authorization'),false);reads++;return Response.json(index)}}};
const url='https://voce.life/mcp', H={'content-type':'application/json','accept':'application/json, text/event-stream'};
const rpc=async(method,params,id=1,headers={})=>handlePublicMcp(new Request(url,{method:'POST',headers:{...H,...headers},body:JSON.stringify({jsonrpc:'2.0',id,method,params})}),env);
let r=await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});assert.equal(r.status,200);assert.equal((await r.json()).result.protocolVersion,'2025-11-25');
r=await rpc('tools/list',{});const tools=(await r.json()).result.tools;assert.deepEqual(tools.map(t=>t.name),['search','fetch']);assert(tools.every(t=>t.annotations.readOnlyHint&&t.outputSchema));
const search=async q=>(await (await rpc('tools/call',{name:'search',arguments:{query:q}})).json()).result.structuredContent.results;
for(const q of ['mammographie DXA','post-saas MCP','cognition','oncologie','esoscheletri','retinal screening']){const hits=await search(q);assert(hits.length>0&&hits.length<=8,q);assert(hits.every(x=>x.url.startsWith('https://voce.life/')));console.log('PASS search:',q,hits[0].title)}
for(const q of ['एआई एजेंट की पहचान','智能体身份','هوية وكيل الذكاء الاصطناعي']){
 const translated=await search(q);
 assert.deepEqual(translated,await search('agent identity'),q);
 assert.equal(translated[0].url,'https://voce.life/agent-conformance');
}
const hits=await search('mammographie DXA');
r=await rpc('tools/call',{name:'fetch',arguments:{id:hits[0].id}});const result=(await r.json()).result;assert.equal(result.structuredContent.id,hits[0].id);assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);assert.match(result.structuredContent.metadata.rights,/CORPUS_RIGHTS/);
for(const id of ['https://evil.example/x','../art/vault','topic:nonexistent','__proto__']){const p=await (await rpc('tools/call',{name:'fetch',arguments:{id}})).json();assert.equal(p.result.isError,true)}
assert.equal((await rpc('tools/call',{name:'write',arguments:{}})).status,200);
assert.equal((await rpc('ping',{},1,{origin:'https://evil.example'})).status,403);
assert.equal((await rpc('ping',{},1,{'mcp-protocol-version':'invalid'})).status,400);
assert.equal((await handlePublicMcp(new Request(url),env)).status,405);
assert.equal((await handlePublicMcp(new Request(url,{method:'POST',headers:H,body:'x'.repeat(9000)}),env)).status,413);
assert.equal((await handlePublicMcp(new Request(url,{method:'POST',headers:H,body:JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})}),env)).status,202);
assert.equal(reads,1);assert(index.records.filter(x=>x.kind==='archive-citation').length>1000);
console.log('PASS protocol, bounded public citations, security and cache tests; index records:',index.records.length);
