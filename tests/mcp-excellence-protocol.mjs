import assert from 'node:assert/strict';
import {handlePublicMcp} from '../voce-public-mcp.mjs';
const record={id:'topic:atlas',title:'Oncology genomics',url:'https://voce.life/atlas',text:'Synthetic test record',keywords:'oncology genomics',kind:'topic-overview'};
const env={ASSETS:{fetch:async()=>Response.json({schema:1,records:[record]})}};
async function call(method,params={},headers={}){return handlePublicMcp(new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream',...headers},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),env)}
for(const protocolVersion of ['2025-03-26','2025-06-18','2025-11-25']){const r=await call('initialize',{protocolVersion});assert.equal(r.status,200);assert.equal((await r.json()).result.protocolVersion,protocolVersion);assert.ok(r.headers.get('strict-transport-security'))}
const list=(await (await call('tools/list')).json()).result.tools;
assert.equal(list.length,2);
for(const t of list){assert.equal(t.annotations.readOnlyHint,true);assert.equal(t.annotations.destructiveHint,false);assert.ok(t.outputSchema)}
for(const query of ['oncology','肿瘤学','腫瘍学','종양학']){const r=await (await call('tools/call',{name:'search',arguments:{query}})).json();assert.equal(r.result.structuredContent.results[0].id,record.id)}
const f=await (await call('tools/call',{name:'fetch',arguments:{id:record.id}})).json();assert.equal(f.result.structuredContent.text,record.text);
assert.equal((await call('tools/list',{}, {origin:'https://example.invalid'})).status,403);
assert.equal((await call('tools/list',{}, {'mcp-protocol-version':'invalid'})).status,400);
assert.equal((await (await call('tools/call',{name:'fetch',arguments:{id:'https://example.invalid'}})).json()).result.isError,true);
console.log('Offline protocol and security regression passed; synthetic index only');
