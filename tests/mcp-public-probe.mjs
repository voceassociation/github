// Public, non-sensitive diagnostic. Never follows redirects or prints credentials.
const target=process.argv[2]||'https://voce.life/mcp';
const body={jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'voce-public-probe',version:'1.0.0'}}};
try{
 const r=await fetch(target,{method:'POST',redirect:'manual',headers:{'content-type':'application/json','accept':'application/json, text/event-stream'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 const h={status:r.status,contentType:r.headers.get('content-type'),allow:r.headers.get('allow'),server:r.headers.get('server'),gateway:r.headers.get('x-voce-mcp-version'),location:r.headers.get('location'),hsts:r.headers.get('strict-transport-security')};
 console.log(target,JSON.stringify(h));
 const raw=(await r.text()).slice(0,2000);
 if(!r.ok){console.log('Public response preview:',raw.slice(0,280));process.exitCode=1;}
 else{
  const x=JSON.parse(raw);
  if(x.result?.serverInfo?.name!=='voce-public-research'||x.result?.serverInfo?.version!=='1.0.1'||h.gateway!=='1.0.1'){console.log('Expected gateway version is not live');process.exitCode=1;}
  else if(new URL(target).protocol==='https:'&&!/\bmax-age=[1-9]\d*\b/i.test(h.hsts||'')){console.log('Missing positive HSTS max-age on public HTTPS response');process.exitCode=1;}
  else {
    console.log('PASS public initialize and HTTPS HSTS',x.result.protocolVersion,x.result.serverInfo.version);
    let id=1;
    const rpc=async(method,params)=>{
      const res=await fetch(target,{method:'POST',redirect:'manual',headers:{'content-type':'application/json','accept':'application/json, text/event-stream','mcp-protocol-version':x.result.protocolVersion},body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params}),signal:AbortSignal.timeout(12000)});
      if(!res.ok)throw Error('Live RPC HTTP '+res.status+' '+method);
      const data=await res.json();if(data.error)throw Error('Live RPC error '+method);
      return data.result;
    };
    const catalog=await rpc('tools/list',{});
    if(JSON.stringify(catalog.tools.map(t=>t.name))!==JSON.stringify(['search','fetch'])||!catalog.tools.every(t=>t.annotations?.readOnlyHint===true&&t.annotations?.destructiveHint===false))throw Error('Unexpected live tool contract');
    const branches=[
      ['hybrid CPU GPU QPU','topic:compute'],
      ['open benchmark','topic:compute-benchmark'],
      ['quantum computing QPU','topic:quantum'],
      ['post-quantum cryptography','topic:post-quantum'],
      ['intelligence API','topic:intelligence'],
      ['academy course catalogue','topic:academy-courses'],
      ['scientific publications','topic:scientific-publications'],
      ['media editorial intellectual assets','topic:media-capital'],
      ['international scientific industrial networks','topic:industrial-networks'],
      ['intellectual capital','topic:capital'],
      ['medical scientific research','topic:health-research'],
      ['education knowledge learning assets','topic:education-capital']
    ];
    const query=async(q)=>(await rpc('tools/call',{name:'search',arguments:{query:q}})).structuredContent?.results||[];
    for(const [q,expected] of branches){
      const hits=await query(q);const hit=hits.find(h=>h.id===expected);
      if(!hit||!hit.url.startsWith('https://voce.life/'))throw Error('Missing live branch '+expected);
      const item=(await rpc('tools/call',{name:'fetch',arguments:{id:expected}})).structuredContent;
      if(item?.id!==expected||item.url!==hit.url||!item.metadata?.rights?.includes('CORPUS_RIGHTS'))throw Error('Invalid live citation '+expected);
      console.log('PASS live branch',expected,hit.url);
    }
    for(const [q,expected] of [['后量子密码学','topic:post-quantum'],['التشفير ما بعد الكم','topic:post-quantum'],['क्वांटम कंप्यूटिंग','topic:quantum'],['cryptographie post-quantique','topic:post-quantum'],['crittografia post-quantistica','topic:post-quantum']]){
      if(!(await query(q)).some(h=>h.id===expected))throw Error('Live multilingual discovery failed '+q);
    }
    const denied=await rpc('tools/call',{name:'fetch',arguments:{id:'../art/vault'}});
    if(denied?.isError!==true)throw Error('Live private route refusal failed');
    console.log('PASS live strategic search/fetch, multilingual discovery and private route refusal: '+branches.length+' branches');
  }
 }
}catch(e){console.error('Public probe:',e.message);process.exitCode=1;}
