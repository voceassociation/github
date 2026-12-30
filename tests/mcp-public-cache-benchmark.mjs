// Reproducible local comparison, not a network SLA or external ranking.
// node tests/mcp-public-cache-benchmark.mjs /path/to/baseline/voce-public-mcp.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {handlePublicMcp as candidate} from '../voce-public-mcp.mjs';
if(process.argv.length!==3)throw Error('Pass the baseline module path (with its adjacent vocabulary module)');
const {handlePublicMcp:baseline}=await import(pathToFileURL(resolve(process.argv[2])));
const raw=await readFile(new URL('../data/mcp-public-index.json',import.meta.url),'utf8');
const index=JSON.parse(raw);
const makeEnv=()=>({ASSETS:{fetch:async()=>new Response(raw,{headers:{'content-type':'application/json'}})}});
const targets=[
 'agent identity','智能体身份','quantum computing','post-quantum cryptography','oncology',
 'intellectual capital','hybrid CPU GPU QPU','scientific publications','rehabilitation robotics',
 'retinal screening','mammographie DXA','genomics','education courses','AI governance',
 'intelligence API','post-saas MCP','cognition','open benchmark',
 'agent permissions','medical research','esoscheletri','oncologie'
];
const holdout=[
 'governance audit traceability','medical technology prevention','architecture heritage',
 'digital public infrastructure','clinical research evidence','science education research',
 'artificial intelligence','medical imaging','cognitive development','autonomous execution',
 'European regulation','knowledge graph','ultrasound diagnosis','impossible synthetic zzqqxx',
 'quantum hardware simulation','agent safety public accountability','investigazione scientifica',
 'cybersécurité résilience'
];
const discovery=['initialize','tools/list'];
const req=(group,value,id)=>new Request('https://voce.life/mcp',{method:'POST',
 headers:{'content-type':'application/json','accept':'application/json,text/event-stream'},
 body:JSON.stringify({jsonrpc:'2.0',id,method:group==='discovery'?value:'tools/call',
 params:group==='discovery'?{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'benchmark',version:'1'}}:{name:'search',arguments:{query:value}}})});
const timed=async(fn,env,group,value,id)=>{
 const request=req(group,value,id);const start=performance.now();
 const response=await fn(request,env);const body=await response.text();
 return {ms:performance.now()-start,status:response.status,body};
};
const envs=[makeEnv(),makeEnv()], fns=[baseline,candidate];
const compare=async(group,values,repetitions,cold=false)=>{
 const times=[[],[]];let checked=0;
 for(let i=0;i<repetitions*values.length;i++){
   const value=values[i%values.length], out=[];
   for(const lane of i%2?[1,0]:[0,1]){
     const r=await timed(fns[lane],cold?makeEnv():envs[lane],group,value,i);
     times[lane].push(r.ms);out[lane]=r;
   }
   assert.equal(out[0].status,200);
   assert.equal(out[1].status,out[0].status);
   assert.equal(out[1].body,out[0].body,group+': '+value);
   checked++;
 }
 const stats=xs=>{xs.sort((a,b)=>a-b);const p=n=>+xs[Math.ceil(n*xs.length)-1].toFixed(4);return {n:xs.length,p50:p(.5),p95:p(.95),p99:p(.99)};};
 return {checked,baselineMs:stats(times[0]),candidateMs:stats(times[1])};
};
// First-touch compares independent index generations; warm requests mix alternating lanes.
const cold=await compare('search',targets,3,true);
const coldHoldout=await compare('search',holdout,3,true);
// Warm both handlers on every fixed topic and holdout before recording.
for(const q of [...targets,...holdout])for(let j=0;j<2;j++)await timed(fns[j],envs[j],'search',q,0);
const hot=await compare('search',targets,30);
const unknown=await compare('search',holdout,30);
const mixed=await compare('search',targets.flatMap((x,i)=>[x,holdout[i%holdout.length]]),20);
const protocol=await compare('discovery',discovery,100);
console.log(JSON.stringify({node:process.version,indexSha256:createHash('sha256').update(raw).digest('hex'),
 records:index.records.length,cold,coldHoldout,hot,holdout:unknown,mixed,discovery:protocol,
 scope:'Local handler wall time; shared fixed public-topic cache only, no network, no hosting, no external score.'},null,2));
