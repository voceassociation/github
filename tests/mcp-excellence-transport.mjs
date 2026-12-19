import assert from 'node:assert/strict';
import https from 'node:https';
import {performance} from 'node:perf_hooks';
import {setTimeout as delay} from 'node:timers/promises';
const endpoint='https://voce.life/mcp';
for(const mode of ['fresh','reuse']){
const agent=mode==='reuse'?new https.Agent({keepAlive:true,maxSockets:1,maxCachedSessions:0}):false;
try{for(let i=0;i<10;i++){
 const start=performance.now(), phases={};
 const payload=JSON.stringify({jsonrpc:'2.0',id:i,method:'tools/list',params:{}});
 await new Promise((resolve,reject)=>{
  const req=https.request(endpoint,{method:'POST',agent,headers:{'content-type':'application/json',accept:'application/json','content-length':Buffer.byteLength(payload)}},res=>{
   phases.ttfbMs=performance.now()-start;let body='';
   res.setEncoding('utf8');res.on('data',chunk=>body+=chunk);res.on('error',reject);
   res.on('end',()=>{try{assert.equal(res.statusCode,200);assert.equal(JSON.parse(body).id,i);console.log(JSON.stringify({scope:'HTTPS transport comparison; DNS resolver cache possible',mode,reusedSocket:req.reusedSocket,...phases,totalMs:performance.now()-start,edge:res.headers['cf-ray']?.split('-').pop()||null}));resolve();}catch(e){reject(e)}});
  });
  req.on('socket',s=>{s.once('lookup',()=>phases.lookupMs=performance.now()-start);s.once('connect',()=>phases.connectMs=performance.now()-start);s.once('secureConnect',()=>phases.tlsMs=performance.now()-start)});
  req.on('error',reject);req.setTimeout(10000,()=>req.destroy(Error('timeout')));req.end(payload);
 });
 await delay(300);
}

}finally{if(agent)agent.destroy()}
}
