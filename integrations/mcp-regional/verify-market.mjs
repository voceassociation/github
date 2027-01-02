// Node 24. Run on a trusted probe in each country. No client queries or credentials.
// node verify-market.mjs AE https://approved-host.example/mcp
// Omit the URL to check the public service. Location is declared, never inferred.
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const [country,endpoint='https://voce.life/mcp']=process.argv.slice(2);
assert(['AE','SA','QA','OM','BH','KW','IL','RU','UNKNOWN'].includes(country));
const url=new URL(endpoint);
assert(url.protocol==='https:' && !url.username && !url.password && !url.port &&
  url.pathname==='/mcp' && !url.search && !url.hash && url.href===endpoint);
const observations=[];
function post(method,params){
  const id=randomUUID();
  const result=spawnSync('curl',['-q','--silent','--show-error','--max-time','12',
    '--max-filesize','131072','--proto','=https','--no-sessionid',
    '-H','Content-Type: application/json','-H','Accept: application/json, text/event-stream',
    '--data-binary','@-','-w','\n%{http_code} %{time_namelookup} %{time_connect} %{time_appconnect} %{time_total} %header{cf-ray}',endpoint],
    {encoding:'utf8',input:JSON.stringify({jsonrpc:'2.0',method,id,params})});
  assert.equal(result.status,0,'curl failed or timed out');
  const n=result.stdout.lastIndexOf('\n');
  const [status,dns,tcp,tls,total,ray]=result.stdout.slice(n+1).split(' ');
  assert.equal(status,'200','Anonymous HTTP '+status);
  const packet=JSON.parse(result.stdout.slice(0,n));
  assert(packet.jsonrpc==='2.0' && packet.id===id && !packet.error && packet.result && !packet.result.isError);
  const ms=t=>Math.round(Number(t)*100000)/100;
  assert(ms(total)>0);
  observations.push({operation:params.name||method,edge:ray?.match(/-([A-Z]{3})$/)?.[1]??null,
    cumulativeMs:{dns:ms(dns),connect:ms(tcp),tls:ms(tls),total:ms(total)}});
  return packet.result;
}
try{
  const init=post('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'voce-check',version:'1'}});
  assert.equal(init.serverInfo.name,'voce-public-research');
  assert.equal(init.protocolVersion,'2025-06-18');
  assert.deepEqual(post('tools/list',{}).tools.map(t=>t.name).sort(),['fetch','search']);
  const item=post('tools/call',{name:'search',arguments:{query:'agent identity'}}).structuredContent.results[0];
  assert(item.id && new URL(item.url).origin==='https://voce.life');
  const record=post('tools/call',{name:'fetch',arguments:{id:item.id}}).structuredContent;
  assert.equal(record.id,item.id);
  assert.equal(record.url,item.url);
} catch(e) {
  process.exitCode=1;
  console.error('Probe rejected',e.code||e.name, String(e.message).match(/^Anonymous HTTP [0-9]{3}/)?.[0]||'');
} finally {
  console.log(JSON.stringify({date:new Date().toISOString(),declaredCountry:country,endpoint,
    proxyConfigured:Boolean(process.env.HTTPS_PROXY||process.env.https_proxy||process.env.ALL_PROXY||process.env.all_proxy),
    functional:!process.exitCode,observations}));
}
