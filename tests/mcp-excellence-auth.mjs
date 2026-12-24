import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {performance,monitorEventLoopDelay} from 'node:perf_hooks';
import {makeServer} from '../services/voce-platform/server.mjs';
const token=randomBytes(32).toString('hex');
const server=makeServer({token});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try {
 const url='http://127.0.0.1:'+server.address().port+'/v1/compute';
 const samples=[];
 for(let i=0;i<12;i++){
  const start=performance.now();
  const r=await fetch(url,{headers:{authorization:'Bearer '+token}});
  assert.equal(r.status,404);
  await r.text();
  samples.push(performance.now()-start);
 }
 for(const headers of [{},{authorization:'Bearer '+ 'x'.repeat(token.length)},{authorization:'Bearer '+token,origin:'https://example.com'}]){
  const r=await fetch(url,{headers});assert.equal(r.status,403);await r.text();
 }
 const cpuStart=process.cpuUsage();
 const wallStart=performance.now();
 const batch=await Promise.all(Array.from({length:16},async(_,i)=>{
  const response=await fetch(url,{headers:{authorization:'Bearer '+(i%2?token:'x'.repeat(token.length))}});
  const status=response.status;await response.text();
  assert.ok(status===429||status===(i%2?404:403));
  return status;
 }));
 assert.ok(batch.includes(429),'authentication budget must reject excess requests');
 const cpu=process.cpuUsage(cpuStart);
 console.log(JSON.stringify({scope:'local bounded concurrent authentication; no provider calls',requests:batch.length,rateLimited:batch.filter(x=>x===429).length,wallMs:performance.now()-wallStart,cpuMs:(cpu.user+cpu.system)/1000}));
 const histogram=monitorEventLoopDelay({resolution:10});
 histogram.enable();
 const sustainedStart=process.cpuUsage();
 const counts={403:0,429:0};
 try{
  for(let round=0;round<20;round++){
   await Promise.all(Array.from({length:8},async()=>{
    const response=await fetch(url,{headers:{authorization:'Bearer '+'x'.repeat(token.length)}});
    assert.ok(response.status===403||response.status===429);
    counts[response.status]++;await response.text();
   }));
   await delay(100);
  }
 }finally{histogram.disable();}
 assert.ok(counts[429]>0);
 const sustainedCpu=process.cpuUsage(sustainedStart);
 await delay(4500);
 const recovered=await fetch(url,{headers:{authorization:'Bearer '+token}});
 assert.equal(recovered.status,404);await recovered.text();
 console.log(JSON.stringify({scope:'bounded local sustained invalid authentication and recovery',requests:160,counts,cpuMs:(sustainedCpu.user+sustainedCpu.system)/1000,eventLoopP99Ms:histogram.percentile(99)/1e6,recovery:'PASS'}));
 samples.sort((a,b)=>a-b);
 console.log(JSON.stringify({scope:'local HTTP authentication; no provider calls',n:samples.length,p50Ms:samples[5],p95Ms:samples[11],negativeCases:3}));
} finally {await new Promise(resolve=>server.close(resolve));}
