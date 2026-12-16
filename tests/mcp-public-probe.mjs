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
  else console.log('PASS public initialize and HTTPS HSTS',x.result.protocolVersion,x.result.serverInfo.version);
 }
}catch(e){console.error('Public probe:',e.message);process.exitCode=1;}
