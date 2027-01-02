// Opt-in preflight from the actual client network. Only public synthetic calls.
// Run outside the request path and pin the returned URL for the entire session.
import {request,Agent} from 'node:https';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
export const canonical='https://voce.life/mcp';
export function choose(scores){
 const ranked=scores.filter(x=>x.ms.length===3&&x.ms.every(t=>Number.isFinite(t)&&t>0))
 .map(x=>({url:x.url,median:[...x.ms].sort((a,b)=>a-b)[1]})).sort((a,b)=>a.median-b.median);
 if(!ranked.length)return null;
 const primary=ranked.find(x=>x.url===canonical);
 if(primary&&primary.median-ranked[0].median<5)return canonical;
 return ranked[0].url;
}
function check(url,trace){
 const id=randomUUID();
 const body=JSON.stringify({jsonrpc:'2.0',id,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'voce-route',version:'1'}}});
 const t=performance.now();
 return new Promise(resolve=>{
  let settled=false;
  const done=value=>{
    if(settled)return;
    settled=true;
    trace.elapsedMs=performance.now()-t;
    trace.valid=value!==null;
    clearTimeout(timer);resolve(value);
  };
  const req=request(url,{method:'POST',agent:new Agent({keepAlive:false,maxCachedSessions:0,proxyEnv:process.env}),headers:{'content-type':'application/json',accept:'application/json, text/event-stream','content-length':Buffer.byteLength(body)}},res=>{
   trace.status=res.statusCode;
   trace.headersMs=performance.now()-t;
   trace.edge=res.headers['cf-ray']?.match(/-([A-Z]{3})$/)?.[1]??null;
   let data='';
   res.setEncoding('utf8');
   res.on('error',()=>done(null));
   res.on('data',s=>{data+=s;if(data.length>32768){done(null);req.destroy()}});
   res.on('end',()=>{
    try{
     const d=JSON.parse(data);
     done(res.statusCode===200&&d.jsonrpc==='2.0'&&d.id===id&&!d.error&&d.result.protocolVersion==='2025-06-18'&&d.result.serverInfo.name==='voce-public-research'&&d.result.capabilities.tools ? performance.now()-t:null);
    }catch{done(null)}
   });
  });
  const timer=setTimeout(()=>{req.destroy();done(null)},12000);
  req.on('socket',socket=>{
    socket.once('lookup',()=>{trace.lookupEventMs=performance.now()-t});
    socket.once('connect',()=>{trace.connectEventMs=performance.now()-t});
    socket.once('secureConnect',()=>{trace.tlsEventMs=performance.now()-t});
  });
  req.on('error',()=>done(null));
  req.end(body);
 });
}
export async function sampleEndpoint(url,probe=check){
 const ms=[],samples=[];
 for(let n=0;n<3;n++){
  const trace={};
  const value=await probe(url,trace);
  samples.push(trace);
  ms.push(value);
  // One failure already disqualifies this endpoint for the session.
  if(!Number.isFinite(value)||value<=0)break;
 }
 return {url,ms,samples};
}
export async function select(approved){
 // Supply only operator-reviewed VOCE hosts, never URLs obtained from requests.
 const hosts=[...new Set([canonical,...approved])];
 if(hosts.length>4||hosts.some(s=>!/^https:\/\/[a-z0-9.-]+\/mcp$/.test(s)||new URL(s).href!==s))throw Error('Invalid endpoint list');
 const scores=await Promise.all(hosts.map(url=>sampleEndpoint(url)));
 return {endpoint:choose(scores),scores};
}
