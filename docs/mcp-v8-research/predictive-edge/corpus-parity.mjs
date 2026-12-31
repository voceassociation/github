import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import v7 from '../live-v7/public-only-entry.mjs';
import v8 from '../candidate-v8/public-only-entry.mjs';
const raw=await readFile(process.argv[2]||'predictive-edge/public-index.json');
const hash=createHash('sha256').update(raw).digest('hex');
assert.equal(hash,'e748d964642c97fc8fa1edae4d738915cbd65a63ada0c9818d689e03ecd6c4b4');
const {records}=JSON.parse(raw);
const env=()=>({ASSETS:{fetch:async req=>new URL(req.url).pathname==='/data/mcp-public-index.json'?new Response(raw):new Response(null,{status:404})}});
const a=env(), b=env();
const query = new Set(['agent identity','oncology','智能体身份','에이전트 신원','एजेंट पहचान','التعليم','cognition','not-a-valid-match-7602']);
for(const x of records.filter((_,i)=>i%9===0)){query.add(x.title.slice(0,100));}
const calls=[...records.map(x=>({name:'fetch',arguments:{id:x.id}})),...Array.from(query,q=>({name:'search',arguments:{query:q}}))];
async function call(worker,env,params,id){
 const r=await worker.fetch(new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params})}),env);
 return [r.status,[...r.headers],await r.text()];
}
let valid=0;
for(const [i,params] of calls.entries()){
 const x=await call(v7,a,params,i),y=await call(v8,b,params,i);
 assert.deepEqual(y,x,JSON.stringify(params));
 if(params.name==='fetch'&&!JSON.parse(x[2]).result?.isError)valid++;
}
console.log(JSON.stringify({index_sha256:hash,records:records.length,search_queries:query.size,pairs:calls.length,fetch_success:valid,assets_mode:'real public corpus; projected/sharded bindings return fixture 404; Node 24'}));
