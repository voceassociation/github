import {serve,dispatch} from './server.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {once} from 'node:events';
const rows=JSON.parse(readFileSync(new URL('index.json',import.meta.url))).records;
assert.equal(rows.length,1981);
const headers={'content-type':'application/json',accept:'application/json, text/event-stream'};
const packet=(method,params)=>JSON.stringify({jsonrpc:'2.0',id:1,method,params});
for(const {id} of rows){
 const r=await dispatch('POST',headers,packet('tools/call',{name:'fetch',arguments:{id}}));
 assert.equal((await r.json()).result?.structuredContent?.id,id);
}
const server=serve().listen(0,'127.0.0.1');
await once(server,'listening');
try{
 const base='http://127.0.0.1:'+server.address().port;
 const post=async (method,params)=>{const r=await fetch(base+'/mcp',{method:'POST',headers,body:packet(method,params)});assert.equal(r.status,200);const obj=await r.json();assert.equal(obj.id,1);return obj.result};
 assert.equal((await post('initialize',{protocolVersion:'2025-06-18'})).serverInfo.name,'voce-public-research');
 assert.deepEqual((await post('tools/list')).tools.map(x=>x.name),['search','fetch']);
 assert.deepEqual(await post('ping'),{});
 const hits=(await post('tools/call',{name:'search',arguments:{query:'agent identity'}})).structuredContent.results;
 assert.ok(hits.length);
 assert.equal((await post('tools/call',{name:'fetch',arguments:{id:hits[0].id}})).structuredContent.id,hits[0].id);
 for(const [path,opts,status] of [['/healthz',{},200],['/index.json',{},404],['/mcp',{},405],['/mcp',{method:'HEAD'},204],['/mcp',{method:'POST',headers:{...headers,origin:'https://invalid.example'},body:'{}'},403],['/mcp',{method:'POST',headers,body:'x'.repeat(8193)},413],['/mcp',{method:'OPTIONS',headers:{origin:'https://chatgpt.com','access-control-request-method':'POST'}},204]]){
  assert.equal((await fetch(base+path,opts)).status,status)
 }
 console.log('1981 record lookups and 12 HTTP checks passed');
}finally{server.close()}
import {choose,canonical} from './select.mjs';
const alt='https://example.org/mcp';
const test=(a,b)=>choose([{url:canonical,ms:a},{url:alt,ms:b}]);
assert.equal(test([61,62,60],[47,45,46]),alt);
assert.equal(test([61,62,60],[57,58,59]),canonical);
assert.equal(test([61,62,60],[2,null,2]),canonical);
assert.equal(test([null,null,null],[null,2,2]),null);
console.log('4 route selection checks passed');
import {sampleEndpoint} from './select.mjs';
for(const stop of [0,1,2,3]){
 let calls=0;
 const result=await sampleEndpoint(alt,async()=>calls++===stop?null:35);
 assert.equal(calls,Math.min(stop+1,3));
 assert.equal(result.samples.length,calls);
 assert.equal(choose([result]),stop===3?alt:null);
}
console.log('4 early termination checks passed');
