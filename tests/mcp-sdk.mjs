import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {handlePublicMcp} from '../voce-public-mcp.mjs';
import production from '../art-vault-private-download-entry.js';
import baseWorker from '../worker.js';
const live=process.env.VOCE_MCP_LIVE==='1';
let server;
let url=new URL(process.env.VOCE_MCP_URL||'https://voce.life/mcp');
if(!live){
 const index=await readFile(new URL('../data/mcp-public-index.json',import.meta.url));
 const env={ASSETS:{fetch:async()=>new Response(index,{headers:{'content-type':'application/json'}})}};
 server=createServer(async(req,res)=>{
  try{const chunks=[];for await(const c of req)chunks.push(c);
   const handler=req.url.startsWith('/api/mcp')?baseWorker:production;
   const r=await handler.fetch(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}),env,{});
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(500);res.end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 url=new URL('http://127.0.0.1:'+server.address().port+'/mcp');
}
try{
 const client=new Client({name:'voce-mcp-sdk-test',version:'1.0.0'});
 try{
 await client.connect(new StreamableHTTPClientTransport(url));
 const {tools}=await client.listTools();assert.deepEqual(tools.map(t=>t.name),['search','fetch']);
 for(const tool of tools){const key=tool.name==='search'?'query':'id';assert.equal(tool.annotations?.readOnlyHint,true);assert.equal(tool.annotations?.destructiveHint,false);assert(tool.inputSchema.properties[key].description.length>15);assert.equal(tool.inputSchema.examples[0][key],tool.inputSchema.properties[key].examples[0]);}
 const example=await client.callTool({name:'fetch',arguments:tools[1].inputSchema.examples[0]});assert(!example.isError);assert.equal((example.structuredContent||JSON.parse(example.content[0].text)).id,'topic:atlas');
 const search=await client.callTool({name:'search',arguments:{query:'mammographie DXA'}});
 const hits=search.structuredContent?.results||JSON.parse(search.content[0].text).results;assert(hits?.length>0);
 const fetched=await client.callTool({name:'fetch',arguments:{id:hits[0].id}});
 const record=fetched.structuredContent||JSON.parse(fetched.content[0].text);assert.equal(record.id,hits[0].id);assert(record.url.startsWith('https://voce.life/'));assert(record.text.length>0);
 console.log('PASS actual MCP SDK client:',live?'production':'local',record.title,record.url);
 if(!live){
  const alt=new Client({name:'voce-alias-test',version:'1.0.0'});
  try{await alt.connect(new StreamableHTTPClientTransport(new URL('/api/mcp',url)));assert.deepEqual((await alt.listTools()).tools.map(t=>t.name),['search','fetch']);console.log('PASS base Worker /api/mcp route');}finally{await alt.close();}
 }
 }finally{await client.close()}
}finally{if(server)await new Promise(r=>server.close(r))}
