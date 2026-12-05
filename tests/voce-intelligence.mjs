import assert from 'node:assert/strict';
import {research,packet,citationCheck} from '../voce-intelligence-core.mjs';
const hit={id:'topic:tech-fr',title:'VOCE santé',url:'https://voce.life/fr/health-agent#medical-technologies'};
let calls=0;
const mock=async(u,init)=>{assert.equal(u,'/mcp');assert.equal(init.credentials,'omit');calls++;const m=JSON.parse(init.body);if(m.method==='notifications/initialized')return new Response(null,{status:202});let result;
 if(m.method==='initialize')result={protocolVersion:'2025-11-25',serverInfo:{name:'voce-public-research'}};
 else if(m.params.name==='search')result={structuredContent:{results:[hit,{id:'bad',title:'bad',url:'https://evil.example/'}]}};
 else {assert.equal(m.params.arguments.id,hit.id);result={structuredContent:{...hit,text:'Documentary research only.',metadata:{type:'topic-overview',scope:'Not clinical validation'}}}}
 return Response.json({jsonrpc:'2.0',id:m.id,result});
};
const r=await research('mammographie DXA',mock);assert.equal(calls,4);assert.equal(r.sources.length,1);assert.equal(r.sources[0].url,hit.url);
const p=packet(r.query,r.sources,'fr');assert.match(p,/French/);assert.match(p,/voce\.life/);assert.doesNotMatch(p,/evil\.example/);
assert.deepEqual(citationCheck('[S1] [S99]',r.sources),{valid:[1],unknown:[99],missing:false});
await assert.rejects(research('',mock));assert.throws(()=>packet('q',[]));console.log('PASS documentary MCP workflow, reference validation, portable packet, citation syntax checks');
