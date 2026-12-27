import assert from 'node:assert/strict';
// Candidate-only parity test; no Worker deployment, routing, or private data.
// Run from the checked-out repository on Node 24+.
import {mkdtemp,copyFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.cwd());
const temp=await mkdtemp(join(tmpdir(),'voce-mcp-isolation-'));
const entry="import {handlePublicMcp} from './voce-public-mcp.mjs';\nexport default {fetch(request,env){ const path=new URL(request.url).pathname; if(!/^\\/(?:api\\/)?mcp\\/?$/.test(path)) return new Response('Not Found',{status:404,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}}); return handlePublicMcp(request,{ASSETS:env.ASSETS})}};\n";
try{
 for(const name of ['voce-public-mcp.mjs','voce-search-vocabulary.mjs'])await copyFile(join(root,name),join(temp,name));
 await writeFile(join(temp,'isolated-entry.mjs'),entry);
 const full=(await import(pathToFileURL(join(root,'art-vault-private-download-entry.js')).href)).default;
 const iso=(await import(pathToFileURL(join(temp,'isolated-entry.mjs')).href)).default;
const publicData={schema:1,records:[
{id:'topic:atlas',title:'Agent identity',url:'https://voce.life/atlas',text:'Public atlas overview',keywords:'agent identity atlas',kind:'topic-overview',date:'2026-12-20'},
{id:'topic:quantum',title:'Quantum computation',url:'https://voce.life/quantum',text:'Public note',keywords:'quantum computation cpu gpu qpu',kind:'topic-overview',date:'2026-12-20'},
{id:'private:bad',title:'Bad',url:'https://voce.life/art/vault/credentials.txt',text:'EXCLUDE',keywords:'agent identity atlas',kind:'topic-overview'}]};
let assetCalls=0;
const env={ASSETS:{async fetch(r){assetCalls++;assert.equal(r.url,'https://voce.life/data/mcp-public-index.json');return Response.json(publicData)}}};
const H={'content-type':'application/json',accept:'application/json, text/event-stream'};
const cases=[
 ['initialize', {protocolVersion:'2025-03-26'}],['initialize',{protocolVersion:'2025-06-18'}],['initialize',{protocolVersion:'2025-11-25'}],['initialize',{protocolVersion:'2020-01-01'}],
 ['initialize',{}],['ping',{}],['tools/list',{}],['notifications/initialized',{},true],['not-supported',{}],
 ['tools/call',{name:'search',arguments:{query:'agent identity'}}],['tools/call',{name:'search',arguments:{query:'quantum'}}],['tools/call',{name:'fetch',arguments:{id:'topic:atlas'}}],['tools/call',{name:'fetch',arguments:{id:'private:bad'}}],['tools/call',{name:'fetch',arguments:{id:'invalid url'}}],['tools/call',{name:'other',arguments:{}}]
];
const req=(url,method,headers,body)=>new Request(url,{method,headers,...(body===undefined?{}:{body})});
const response=async r=>[r.status,[...r.headers],await r.text()];
let compared=0;
const compare=async(path,method,headers,body)=>{let a=await response(await full.fetch(req('https://voce.life'+path,method,headers,body),env));let b=await response(await iso.fetch(req('https://voce.life'+path,method,headers,body),env));assert.deepEqual(a,b);compared++;return a};
for(const path of ['/mcp','/mcp/','/api/mcp','/api/mcp/']){
 for(const origin of [undefined,'https://chatgpt.com','https://claude.ai','https://example.invalid']){
  const h=origin?{...H,origin}:H;
  for(const [method,params,omitId] of cases){
   const body=JSON.stringify({jsonrpc:'2.0',...(omitId?{}:{id:'id-'+compared}),method,params});
   const r=await compare(path,'POST',h,body);
   assert(!r[2].includes('EXCLUDE'));
   if(origin==='https://example.invalid')assert.equal(r[0],403);
  }
  await compare(path,'OPTIONS',h);
  await compare(path,'GET',h);
  await compare(path,'POST',h,'not json');
  await compare(path,'POST',h,'{"jsonrpc":"1.0","method":"ping","id":1}');
  await compare(path,'POST',{...h,'content-type':'text/plain'},'{}');
  await compare(path,'POST',{...h,accept:'text/event-stream'},'{}');
  await compare(path,'POST',{...h,'mcp-protocol-version':'bad'},'{}');
  await compare(path,'POST',{...h,'content-length':'9999'},'{}');
 }
}
for(const p of ['/','/mcp-connect','/art/vault/credentials.txt','/api/mcpx','/mcp/private','/api/v1/compute','/mcp-other','/api/mcp//']){
 assert.equal((await iso.fetch(req('https://voce.life'+p,'GET',H),env)).status,404);
}
assert.equal(compared,368);assert.equal(assetCalls,2);
console.log(JSON.stringify({pairedResponses:compared,outsiderRouteDenials:8,assetCalls,scope:'frozen full vs isolated local entry, synthetic public records only'}));

}finally{await rm(temp,{recursive:true,force:true})}
