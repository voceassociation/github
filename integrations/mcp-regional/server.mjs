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
const accepted=new Set(['content-type','origin','accept','mcp-protocol-version','access-control-request-method']);
export function serve(){
 const server=createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:16384},async(req,res)=>{
  const stop=code=>{res.writeHead(code,{'cache-control':'no-store','connection':'close'});res.end()};
  try{
   const path=req.url.split('?')[0];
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
   res.writeHead(reply.status,Object.fromEntries(reply.headers));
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
