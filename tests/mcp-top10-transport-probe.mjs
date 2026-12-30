// Manual bounded probe. No credentials, no tool calls, no retry, no production changes.
// node tests/mcp-top10-transport-probe.mjs --live --region EU
// node tests/mcp-top10-transport-probe.mjs --self-test
// node tests/mcp-top10-transport-probe.mjs --self-test --stress (1,000 loopback requests)
import http from 'node:http';
import https from 'node:https';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {setTimeout as sleep} from 'node:timers/promises';

const args=process.argv.slice(2);
const self=args.includes('--self-test'), live=args.includes('--live');
assert.notEqual(self,live,'Choose one: --self-test or --live');
const region=args[args.indexOf('--region')+1];
if(live) assert.match(region||'',/^(EU|US|ASIA|UNKNOWN)$/,'Label actual runner region EU, US, ASIA or UNKNOWN (unverified)');
// UNKNOWN is intentional for GitHub-hosted runners whose location is not guaranteed.
const stress=args.includes('--stress');
assert(!stress||self,'Stress mode is loopback-only; live traffic remains bounded');
const count=self?(stress?100:3):10;
const operations=['initialize','notifications/initialized','ping','tools/list','voce/probe-unsupported'];
const q=(xs,p)=>xs.length?Number([...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1].toFixed(3)):null;
let fixture,fixtureRay=0;
if(self){
 fixture=http.createServer((req,res)=>{
  let s='';req.on('data',v=>s+=v);req.on('end',()=>{
   const m=JSON.parse(s);res.setHeader('cf-ray',(++fixtureRay).toString(16).padStart(16,'0')+'-TST');res.setHeader('cache-control','no-store');res.setHeader('content-type','application/json; charset=utf-8');
   if(m.method==='notifications/initialized'){res.statusCode=202;res.end();return}
   const result=m.method==='initialize'?{protocolVersion:'2025-11-25',serverInfo:{name:'fixture',version:'1'},capabilities:{tools:{}}}:m.method==='tools/list'?{tools:[{name:'search'},{name:'fetch'}]}:{};
   res.end(JSON.stringify({jsonrpc:'2.0',id:m.id,...(m.method==='voce/probe-unsupported'?{error:{code:-32601,message:'Method not supported'}}:{result})}));
  })
 });
 await new Promise(r=>fixture.listen(0,'127.0.0.1',r));
}
const url=new URL(self?'http://127.0.0.1:'+fixture.address().port+'/mcp':'https://voce.life/mcp');
const transport=self?http:https;
const common={maxSockets:1,maxFreeSockets:1,maxCachedSessions:0};
const agents={fresh:new transport.Agent({...common,keepAlive:false}),reuse:new transport.Agent({...common,keepAlive:true})};
function request(agent,method,id){
 const startedAtUtc=new Date().toISOString(),start=performance.now();
 const data=JSON.stringify({jsonrpc:'2.0',...(method==='notifications/initialized'?{}:{id}),method,params:method==='initialize'?{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'voce-bounded-transport-probe',version:'1'}}:{}});
 return new Promise((resolve,reject)=>{
  let dns=null,tcp=null,tls=null,ttfb=null;
  const req=transport.request(url,{agent,method:'POST',headers:{'content-type':'application/json','accept':'application/json, text/event-stream','content-length':Buffer.byteLength(data),...(method==='initialize'?{}:{'mcp-protocol-version':'2025-11-25'})}},res=>{
   ttfb=performance.now()-start;let chunks=[],size=0;
   res.on('data',c=>{size+=c.length;if(size>131072){req.destroy(Error('bounded response exceeded'));return}chunks.push(c)});
   res.on('error',reject);
   res.on('end',()=>{try{
    assert.equal(res.headers['cache-control'],'no-store','cache policy');
    const body=Buffer.concat(chunks).toString('utf8');
    if(method==='notifications/initialized'){assert.equal(res.statusCode,202);assert.equal(body,'')}
    else{
     assert.equal(res.statusCode,200);const j=JSON.parse(body);
     assert.equal(j.jsonrpc,'2.0');assert.equal(j.id,id);
     if(method==='voce/probe-unsupported') assert.equal(j.error?.code,-32601);
     else{assert(j.result&&!j.error);if(method==='initialize')assert.equal(j.result.protocolVersion,'2025-11-25');if(method==='tools/list')assert.deepEqual(j.result.tools.map(t=>t.name).sort(),['fetch','search'])}
    }
    // CF-Ray is a response correlation ID from this probe, not a credential. Never log request bodies or other headers.
    const rawRay=String(res.headers['cf-ray']||'');
    const rayId=/^[0-9a-f]{16,32}-[A-Z]{3}$/i.test(rawRay)?rawRay:null;
    resolve({method,status:res.statusCode,bytes:size,reused:!!req.reusedSocket,startedAtUtc,rayId,dns,tcp,tls,ttfb,total:performance.now()-start,colo:rayId?.split('-')[1]||null});
   }catch(e){reject(e)}});
  });
  req.on('socket',socket=>{
   if(socket.connecting){
    socket.once('lookup',()=>dns=performance.now()-start);
    socket.once('connect',()=>tcp=performance.now()-start);
    if(!self)socket.once('secureConnect',()=>tls=performance.now()-start);
   }
  });
  const timer=setTimeout(()=>req.destroy(Error('absolute request timeout')),10000);timer.unref();
  req.once('close',()=>clearTimeout(timer)); req.on('error',reject); req.end(data);
 });
}
let n=0, rows=[],errors=[];
try{
 for(let i=0;i<count;i++){
  for(const mode of i%2?['reuse','fresh']:['fresh','reuse']){
   for(const method of operations){
    try{const row=await request(agents[mode],method,++n);rows.push({mode,...row})}
    catch(e){errors.push({mode,method,error:e.message});throw Error('Probe aborted after first transport/protocol failure; not retried')}
   }
   if(live)await sleep(250);
  }
 }
} finally {
 for(const a of Object.values(agents))a.destroy();
 if(fixture)await new Promise(r=>fixture.close(r));
 const result=[];
 for(const mode of ['fresh','reuse'])for(const method of operations){
  const rs=rows.filter(r=>r.mode===mode&&r.method===method);
  // Report reused socket separately; fresh TCP is not proof of a cold Worker isolate.
  for(const reused of [false,true]){
   const group=rs.filter(r=>r.reused===reused);if(!group.length)continue;
   const metric=k=>({p50:q(group.map(r=>r[k]).filter(Number.isFinite),.5),p95:q(group.map(r=>r[k]).filter(Number.isFinite),.95),p99:q(group.map(r=>r[k]).filter(Number.isFinite),.99)});
   result.push({mode,method,reused,n:group.length,dnsSinceStartMs:metric('dns'),tcpSinceStartMs:metric('tcp'),tlsSinceStartMs:metric('tls'),ttfbMs:metric('ttfb'),totalMs:metric('total'),bytes:[...new Set(group.map(r=>r.bytes))],colos:[...new Set(group.map(r=>r.colo))]});
  }
 }
 const reuseRows=rows.filter(r=>r.mode==='reuse'), reuseCount=reuseRows.filter(r=>r.reused).length;
 console.log(JSON.stringify({scope:self?'loopback fixture, not network or production':'public HTTPS only, not BOTERNITY rank; fresh socket != cold isolate',region:self?'loopback':region,planned:count*2*operations.length,completed:rows.length,errors,reuseCount,reuseTotal:reuseRows.length,rayCoverage:rows.filter(r=>r.rayId).length,rows,summary:result},null,2));
 if(self){assert.equal(rows.length,count*2*operations.length);assert.equal(errors.length,0);assert(reuseCount>=count*4);assert(rows.every(r=>r.mode!=='fresh'||!r.reused));assert.equal(new Set(rows.map(r=>r.rayId)).size,rows.length);assert(rows.every(r=>r.rayId&&Number.isFinite(Date.parse(r.startedAtUtc))))}
 else if(!errors.length)assert(reuseCount>=reuseRows.length*.8,'Connection reuse insufficient; comparison invalid');
}
