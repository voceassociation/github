import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {handlePublicMcp} from '../voce-public-mcp.mjs';
const index=JSON.parse(await readFile(new URL('../data/mcp-public-index.json',import.meta.url),'utf8'));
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
const plainHttp=await handlePublicMcp(new Request('http://127.0.0.1/mcp'),env);assert.equal(plainHttp.headers.has('strict-transport-security'),false);
const preflight=await handlePublicMcp(new Request(url,{method:'OPTIONS',headers:{origin:'https://chatgpt.com'}}),env);assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),'https://chatgpt.com');assert.match(preflight.headers.get('strict-transport-security'),/^max-age=31536000$/);
const search=async q=>(await (await rpc('tools/call',{name:'search',arguments:{query:q}})).json()).result.structuredContent.results;
for(const q of ['mammographie DXA','post-saas MCP','cognition','oncologie','esoscheletri','retinal screening']){const hits=await search(q);assert(hits.length>0&&hits.length<=8,q);assert(hits.every(x=>x.url.startsWith('https://voce.life/')));console.log('PASS search:',q,hits[0].title)}
for(const q of ['एआई एजेंट की पहचान','智能体身份','هوية وكيل الذكاء الاصطناعي']){
 const translated=await search(q);
 assert.deepEqual(translated,await search('agent identity'),q);
 assert.equal(translated[0].url,'https://voce.life/agent-conformance');
}
const exampleHits=await search(tools[0].inputSchema.examples[0].query);assert(exampleHits.length>0);
const exampleFetch=await (await rpc('tools/call',{name:'fetch',arguments:tools[1].inputSchema.examples[0]})).json();assert.equal(exampleFetch.result.structuredContent.id,'topic:atlas');assert.equal(exampleFetch.result.structuredContent.url,'https://voce.life/atlas');
const hits=await search('mammographie DXA');
r=await rpc('tools/call',{name:'fetch',arguments:{id:hits[0].id}});const result=(await r.json()).result;assert.equal(result.structuredContent.id,hits[0].id);assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);assert.match(result.structuredContent.metadata.rights,/CORPUS_RIGHTS/);
for(const id of ['https://evil.example/x','../art/vault','topic:nonexistent','__proto__']){const p=await (await rpc('tools/call',{name:'fetch',arguments:{id}})).json();assert.equal(p.result.isError,true)}
const unknown=await (await rpc('tools/call',{name:'write',arguments:{}})).json();assert.equal(unknown.error.code,-32602);
for(const args of [{query:''},{query:'  '},{query:'x'.repeat(241)},{query:'agent identity',unexpected:true}]){const p=await (await rpc('tools/call',{name:'search',arguments:args})).json();assert.equal(p.result.isError,true)}
assert.equal((await rpc('ping',{},1,{origin:'https://evil.example'})).status,403);
assert.equal((await rpc('ping',{},1,{'mcp-protocol-version':'invalid'})).status,400);
assert.equal((await handlePublicMcp(new Request(url),env)).status,405);
assert.equal((await handlePublicMcp(new Request(url,{method:'POST',headers:H,body:'x'.repeat(9000)}),env)).status,413);
assert.equal((await handlePublicMcp(new Request(url,{method:'POST',headers:H,body:JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})}),env)).status,202);
assert.equal(reads,1);assert(index.records.filter(x=>x.kind==='archive-citation').length>1000);
console.log('PASS protocol, bounded public citations, security and cache tests; index records:',index.records.length);
