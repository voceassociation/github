import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const HF='https://huggingface.co';
const VOCE='https://voce.life/mcp';
const kinds=new Set(['models','datasets','spaces']);
const safeId=/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/;

export async function discover(kind, query, request=fetch) {
  assert(kinds.has(kind),'Unsupported resource type');
  assert(typeof query==='string' && query.trim().length>=2 && query.length<=100,'Use a bounded public search term');
  const url=new URL('/api/'+kind,HF);
  url.searchParams.set('search',query.trim());
  url.searchParams.set('limit','5');
  const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{accept:'application/json'}});
  assert(response.ok,'HF Hub HTTP '+response.status);
  const entries=await response.json();
  assert(Array.isArray(entries),'Unexpected HF response');
  return entries.slice(0,5).filter(e=>e && e.private!==true && safeId.test(e.id??e.modelId??'')).map(e=>{
    const id=e.id??e.modelId;
    return {id,url:HF+(kind==='models'?'/':'/'+kind+'/')+id,kind,
      gated:e.gated??null,license:(e.tags??[]).find(t=>typeof t==='string'&&t.startsWith('license:'))??null,
      pipelineTag:typeof e.pipeline_tag==='string'?e.pipeline_tag:null};
  });
}
async function voceReadOnly(){
  let id=0,protocolVersion,sessionId;
  async function send(method,params,notification=false){
    const headers={'content-type':'application/json',accept:'application/json, text/event-stream'};
    if(protocolVersion)headers['mcp-protocol-version']=protocolVersion;
    if(sessionId)headers['mcp-session-id']=sessionId;
    const requestId=++id;
    const response=await fetch(VOCE,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers,
      body:JSON.stringify({jsonrpc:'2.0',method,params,...(notification?{}:{id:requestId})})});
    assert(response.ok,'VOCE MCP HTTP '+response.status);
    sessionId=response.headers.get('mcp-session-id')??sessionId;
    if(notification){await response.body?.cancel();return;}
    let data;
    if(response.headers.get('content-type')?.includes('text/event-stream')){
      const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
      try{while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});assert(buffer.length<500000,'SSE response too large');
        let m;while((m=buffer.match(/\r?\n\r?\n/))){const event=buffer.slice(0,m.index);buffer=buffer.slice(m.index+m[0].length);
          const raw=event.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');if(!raw)continue;
          const item=JSON.parse(raw);if(item.id===requestId){data=item;break;}}
        if(data)break;}}finally{await reader.cancel();}
    }else data=await response.json();
    assert(data && data.id===requestId && !data.error,'Invalid MCP response');
    return data.result;
  }
  const init=await send('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'voce-hf-public-bridge',version:'0.1.0'}});
  protocolVersion=init.protocolVersion;
  await send('notifications/initialized',{},true);
  const {tools}=await send('tools/list',{});
  assert.deepEqual(tools.map(t=>t.name).sort(),['fetch','search']);
  assert(tools.every(t=>t.annotations?.readOnlyHint===true&&t.annotations?.destructiveHint===false));
  const search=await send('tools/call',{name:'search',arguments:{query:'mammographie DXA'}});
  assert(!search.isError && search.structuredContent?.results?.length>0);
  const first=search.structuredContent.results[0];
  const retrieved=await send('tools/call',{name:'fetch',arguments:{id:first.id}});
  assert(!retrieved.isError && retrieved.structuredContent?.id===first.id);
  return {version:init.serverInfo.version,tools:tools.map(t=>t.name),retrieval:'passed'};
}
async function selfTest(){
  const mock=async (url,opts)=>{
    assert.equal(url.origin,HF);assert.equal(url.pathname,'/api/models');assert.equal(url.searchParams.get('limit'),'5');assert.equal(opts.redirect,'error');
    return new Response(JSON.stringify([{id:'Qwen/example',tags:['license:apache-2.0']},{id:'private/test',private:true},{id:'https://bad.example'}]),{headers:{'content-type':'application/json'}});
  };
  const result=await discover('models','Qwen',mock);
  assert.equal(result.length,1);assert.equal(result[0].url,'https://huggingface.co/Qwen/example');
  assert.equal(result[0].license,'license:apache-2.0');
  await assert.rejects(discover('jobs','Qwen',mock));
  await assert.rejects(discover('models','x',mock));
  await assert.rejects(discover('models','Qwen',async()=>new Response('',{status:429})));
  console.log('PASS: mock search, scope, filtering, license metadata, input and HTTP failure handling');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv[2]==='--self-test')await selfTest();
  else if(process.argv[2]==='--live'){
    const results=await discover('models','Qwen');
    assert(results.length>0,'No public HF model metadata returned');
    console.log(JSON.stringify({provider:'Hugging Face Hub',operation:'public model discovery',results},null,2));
    const spaces=await discover('spaces','Voceassociation/voce-global-intelligence');
    console.log(JSON.stringify({operation:'VOCE Space discovery',matching:spaces.filter(x=>x.id.toLowerCase()==='voceassociation/voce-global-intelligence')}));
    console.log(JSON.stringify({provider:'VOCE MCP',...await voceReadOnly()}));
    console.log('PASS: public Hub discovery and VOCE MCP search/fetch in same client; not HF MCP OAuth or external adoption');
  }else{const [kind,query]=process.argv.slice(2);console.log(JSON.stringify(await discover(kind,query),null,2));}
}
