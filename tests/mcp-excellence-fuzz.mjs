import assert from 'node:assert/strict';
import {handlePublicMcp} from '../voce-public-mcp.mjs';
const env={ASSETS:{fetch:async()=>Response.json({schema:1,records:[]})}};
const inputs=['','{','null','[]','true','0','"text"','{"jsonrpc":"2.0"}', 'x'.repeat(9000)];
for(const value of [null,false,0,[],{},'x'.repeat(300),'\u0000','😀','中文','العربية']){
 for(const name of ['search','fetch','unknown']){
  inputs.push(JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:{query:value,id:value}}}));
 }
}
for(const body of inputs){
 const r=await handlePublicMcp(new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream'},body}),env);
 assert.ok(r instanceof Response);
 assert.ok(r.status<500, 'Unexpected server error: '+r.status);
 assert.ok((await r.text()).length<65536);
}
console.log(inputs.length+' deterministic malformed-input cases passed; offline only');
