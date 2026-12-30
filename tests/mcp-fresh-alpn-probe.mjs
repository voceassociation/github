// Bounded fresh-connection HTTP/1.1 versus HTTP/2 diagnostic. No credentials or tool calls.
// Default: trusted loopback TLS fixture, --live: one canonical public MCP endpoint.
import assert from 'node:assert/strict';
import https from 'node:https';
import http2 from 'node:http2';
import tls from 'node:tls';
import {performance} from 'node:perf_hooks';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const live=process.argv[2]==='--live';
assert(process.argv.length===2 || (live&&process.argv.length===3));
const methods=['initialize','notifications/initialized','ping','tools/list','voce/probe-unsupported'];
const loops=live?6:2;
let url,ca,server,temp,nextId=0;
const rows=[];
const percentile=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1];
const fixtureResult=m=>m.method==='initialize'?{protocolVersion:'2025-06-18',serverInfo:{name:'fixture',version:'1'},capabilities:{tools:{}}}:m.method==='tools/list'?{tools:[]}:m.method==='voce/probe-unsupported'?null:{};
function payload(method){
 const m={jsonrpc:'2.0',method};
 if(!method.startsWith('notifications/'))m.id=++nextId;
 if(method==='initialize')m.params={protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'voce-transport-diagnostic',version:'1.0'}};
 return m;
}
function validate(m,status,headers,body){
 assert.equal(status,m.method==='notifications/initialized'?202:200);
 assert.equal(headers['cache-control'],'no-store');
 if(!Object.hasOwn(m,'id')){assert.equal(body,'');return;}
 const j=JSON.parse(body);assert.equal(j.jsonrpc,'2.0');assert.equal(j.id,m.id);
 if(m.method==='voce/probe-unsupported')assert.equal(j.error.code,-32601);
 else if(m.method==='initialize'){assert.equal(j.result.protocolVersion,'2025-06-18');assert(j.result.serverInfo.name)}
 else if(m.method==='tools/list'){assert(Array.isArray(j.result.tools));if(live)assert.deepEqual(j.result.tools.map(x=>x.name).sort(),['fetch','search'])}
 else assert.deepEqual(j.result,{});
}
async function sample(protocol,method,pair){
 const m=payload(method),data=JSON.stringify(m),start=performance.now();
 const t=()=>performance.now()-start;
 const stats={protocol,method,pair,dns:null,tcp:null,tls:null,ttfb:null,total:null,sessionReused:null,alpn:null,colo:null};
 let socket,session,request,timer;
 const headers={'content-type':'application/json',accept:'application/json, text/event-stream','content-length':Buffer.byteLength(data)};
 if(method!=='initialize')headers['mcp-protocol-version']='2025-06-18';
 const opts={ca,rejectUnauthorized:true,minVersion:'TLSv1.3',maxVersion:'TLSv1.3',ALPNProtocols:[protocol]};
 const attach=s=>{socket=s;s.once('lookup',()=>stats.dns=t());s.once('connect',()=>stats.tcp=t());s.once('secureConnect',()=>{stats.tls=t();stats.alpn=s.alpnProtocol;stats.sessionReused=s.isSessionReused()})};
 try{
  await new Promise((resolve,reject)=>{
   const consume=(stream,status,h)=>{
    stats.ttfb=t();const chunks=[];let n=0;
    stream.on('data',c=>{n+=c.length;if(n>131072){reject(Error('response exceeds bound'));stream.destroy();return;}chunks.push(c)});
    stream.once('error',reject);
    stream.once('end',()=>{try{stats.total=t();validate(m,status,h,Buffer.concat(chunks).toString('utf8'));assert.equal(stats.alpn,protocol);assert.equal(stats.sessionReused,false,'not a new full TLS handshake');stats.colo=String(h['cf-ray']||'').match(/-([A-Z]{3})$/)?.[1]??null;if(live)assert(stats.colo,'missing edge region');resolve()}catch(e){reject(e)}});
   };
   if(protocol==='http/1.1'){
    request=https.request(url,{...opts,agent:false,method:'POST',headers},res=>consume(res,res.statusCode,res.headers));
    request.on('socket',attach);request.once('error',reject);request.end(data);
   }else{
    session=http2.connect(url.origin,{createConnection:()=>{const s=tls.connect({...opts,host:url.hostname,port:Number(url.port||443),servername:url.hostname});attach(s);return s}});
    session.once('error',reject);
    request=session.request({':method':'POST',':path':url.pathname,...headers});
    request.once('error',reject);
    request.once('response',h=>consume(request,h[':status'],h));
    request.end(data);
   }
   timer=setTimeout(()=>reject(Error('absolute timeout')),10000);
  });
  rows.push(stats);
 }finally{clearTimeout(timer);request?.destroy();session?.destroy();socket?.destroy()}
}
try{
 if(live)url=new URL('https://voce.life/mcp');
 else{
  temp=await mkdtemp(join(tmpdir(),'voce-fresh-alpn-'));
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',join(temp,'key.pem'),'-out',join(temp,'cert.pem'),'-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost'],{stdio:'ignore',timeout:10000});
  ca=await readFile(join(temp,'cert.pem'));
  server=http2.createSecureServer({key:await readFile(join(temp,'key.pem')),cert:ca,allowHTTP1:true,minVersion:'TLSv1.3',maxVersion:'TLSv1.3'},(req,res)=>{
   const chunks=[];req.on('data',c=>chunks.push(c));req.on('end',()=>{
    const m=JSON.parse(Buffer.concat(chunks)),result=fixtureResult(m);
    res.writeHead(Object.hasOwn(m,'id')?200:202,{'cache-control':'no-store','content-type':'application/json','cf-ray':'0123456789abcdef-TST'});
    res.end(!Object.hasOwn(m,'id')?'':JSON.stringify(result===null?{jsonrpc:'2.0',id:m.id,error:{code:-32601,message:'Method not supported'}}:{jsonrpc:'2.0',id:m.id,result}));
   });
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,resolve)});
  url=new URL('https://localhost:'+server.address().port+'/mcp');
 }
 for(let i=0;i<loops;i++)for(let j=0;j<methods.length;j++){
  const order=(i+j)%2?['h2','http/1.1']:['http/1.1','h2'];for(const proto of order)await sample(proto,methods[j],i*methods.length+j);
 }
 assert.equal(rows.length,loops*methods.length*2);
 const pairs=rows.filter(x=>x.protocol==='h2').map(b=>({a:rows.find(x=>x.pair===b.pair&&x.protocol==='http/1.1'),b})).filter(x=>x.a.colo===x.b.colo);
 const summary=Object.fromEntries(['http/1.1','h2'].map(p=>{
  const a=pairs.map(x=>p==='h2'?x.b:x.a);
  const q=k=>a.length?{p50:percentile(a.map(x=>x[k]),.5),p95:percentile(a.map(x=>x[k]),.95)}:null;
  return [p,{n:a.length,total:q('total'),tls:q('tls'),ttfb:q('ttfb'),under65:a.filter(x=>x.total<=65).length}];
 }));
 console.log(JSON.stringify({scope:live?'fresh full TLS connections from one runner, not global SLA or BOTERNITY':'loopback fixture only',completed:rows.length,matchedColoPairs:pairs.length,summary,rows},null,2));
 assert(pairs.length>=loops*methods.length*.5,'too few matched edge pairs');
}finally{if(server)await new Promise(r=>server.close(r));if(temp)await rm(temp,{recursive:true,force:true})}
