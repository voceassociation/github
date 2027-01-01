import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker from './public-only-entry.mjs';

const index=readFileSync(new URL('index.json',import.meta.url));
const digest=createHash('sha256').update(index).digest('hex');
if(digest!=='e748d964642c97fc8fa1edae4d738915cbd65a63ada0c9818d689e03ecd6c4b4')throw Error('Index version mismatch');
const env={ASSETS:{async fetch(r){
  return r.url==='https://voce.life/data/mcp-public-index.json'
    ? new Response(index):new Response(null,{status:404});
}}};
const url='https://voce.life/mcp';
export async function dispatch(method,headers,body){
  return worker.fetch(new Request(url,{method,headers,body}),env);
}
// Load the validated full index before accepting traffic. No remote asset fetch.
const first=JSON.parse(index).records.find(x=>x.kind==='archive-citation');
const warm=await dispatch('POST',{accept:'application/json','content-type':'application/json'},JSON.stringify({
  jsonrpc:'2.0',id:0,method:'tools/call',params:{name:'fetch',arguments:{id:first.id}}
}));
if((await warm.json()).result?.structuredContent?.id!==first.id)throw Error('Local corpus unavailable');
// Warm the fixed public query table once and render a script-free Studio preview.
const sample=await dispatch('POST',{'content-type':'application/json',accept:'application/json'},JSON.stringify({
 jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search',arguments:{query:'agent identity'}}
}));
const hits=(await sample.json()).result.structuredContent.results;
if(!hits.length)throw Error('No public preview results');
const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const preview=Buffer.from(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>VOCE Public Research MCP</title>
<style>body{margin:6vh auto;padding:0 6%;max-width:760px;font:17px/1.55 system-ui;color:#12263b;background:#f9f9f6}h1{font:normal clamp(36px,6vw,60px)/1 Georgia}a,b{color:#075e58}pre{overflow:auto;background:#10283d;color:white;padding:1em}li{margin:.6em 0}</style>
<b>VOCE ASSOCIATION &nbsp; / &nbsp; RESEARCH</b><h1>Public Research MCP</h1>
<p>Search public research with <code>search</code>. Pass a result ID to <code>fetch</code> for its excerpt and source. Read-only, no key required.</p>
<p lang="zh">检索 VOCE 公开研究资料，获取摘要与来源链接。无需密钥。</p>
<h2>Connect via Streamable HTTP</h2><pre>https://voce.life/mcp</pre>
<h2>Sample search · agent identity</h2><ol>${hits.slice(0,3).map(h=>{
 if(new URL(h.url).origin!=='https://voce.life')throw Error('Invalid preview URL');
 return '<li><a target="_blank" rel="noopener noreferrer" href="'+escapeHTML(h.url)+'">'+escapeHTML(h.title)+'</a></li>';
}).join('')}</ol></html>`);
const accepted=new Set(['content-type','origin','accept','mcp-protocol-version','access-control-request-method']);
export function serve(){
 const server=createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:16384},async(req,res)=>{
  const stop=code=>{res.writeHead(code,{'cache-control':'no-store','connection':'close'});res.end()};
  try{
   const path=req.url.split('?')[0];
   if(path==='/'&&['GET','HEAD'].includes(req.method)&&req.headers.accept?.includes('text/html')){
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','vary':'Accept','cache-control':'no-store','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'"});
    return res.end(preview);
   }
   if((path==='/'||path==='/healthz')&&['GET','HEAD'].includes(req.method)){
    res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
    return res.end(JSON.stringify({service:'voce-public-research',version:13,index:digest,endpoint:'/mcp'}));
   }
   if(path!=='/mcp')return stop(404);
   if(req.headers['content-encoding']&&req.headers['content-encoding']!=='identity')return stop(415);
   if(Number(req.headers['content-length'])>8192)return stop(413);
   const headers=new Headers();
   for(const [k,v] of Object.entries(req.headers))if(accepted.has(k))headers.set(k,v);
   const chunks=[];let n=0;
   for await(const chunk of req.iterator({destroyOnReturn:false})){
    n+=chunk.length;if(n>8192)return stop(413);chunks.push(chunk);
   }
   const reply=await dispatch(req.method,headers,req.method==='POST'?Buffer.concat(chunks):undefined);
   const bytes=Buffer.from(await reply.arrayBuffer());
   res.writeHead(reply.status,{...Object.fromEntries(reply.headers),...(reply.status===204?{}:{'content-length':bytes.length})});
   res.end(bytes);
  }catch{if(!res.headersSent)stop(500);else res.destroy()}
 });
 server.keepAliveTimeout=15000;
 return server;
}
if(import.meta.main){
 const server=serve().listen(Number(process.env.PORT||7860),'0.0.0.0');
 process.once('SIGTERM',()=>server.close());
}
