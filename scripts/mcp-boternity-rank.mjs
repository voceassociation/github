import assert from 'node:assert/strict';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export const TARGET=Object.freeze({rank:10,score:100,latencyMs:65,availability:1,minChecks:10,maxAgeMs:7*86400000});
const NAME='io.github.voceassociation/voce-research';
const ENDPOINT='https://voce.life/mcp';
const RANK_URL='https://boternity.com/mcp-index/server.json?name='+encodeURIComponent(NAME);

export function assess(d,now=Date.now()){
  if(!d||d.name!==NAME||d.url!==ENDPOINT)throw Error('Wrong BOTERNITY server identity');
  const checked=Date.parse(d.checked_at);
  const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  if(!Number.isFinite(checked)||checked>now+300000||
    !Number.isInteger(d.checks_30d)||d.checks_30d<0)
    throw Error('Invalid observation date or check count');
  const fresh=now-checked<=TARGET.maxAgeMs;
  if(d.status!=='ok')return {status:fresh?'UNHEALTHY':'STALE',checked:new Date(checked).toISOString(),checks:d.checks_30d};
  if(!Number.isInteger(d.rank)||d.rank<1||!finite(d.score,0,100)||
    !finite(d.latency_ms,0,Number.MAX_SAFE_INTEGER)||!Number.isInteger(d.tokens)||d.tokens<0)
    throw Error('Invalid ranking metrics');
  const enoughChecks=d.checks_30d>=TARGET.minChecks;
  if(enoughChecks&&!finite(d.availability_30d,0,1))throw Error('Missing mature availability');
  if(d.availability_30d!=null&&!finite(d.availability_30d,0,1))throw Error('Invalid availability');
  const gaps=[];
  const top30=d.rank<=30&&d.score===100&&d.latency_ms<80&&enoughChecks&&d.availability_30d===1&&fresh;
  if(d.rank>TARGET.rank)gaps.push('rank');
  if(d.score<TARGET.score)gaps.push('quality');
  if(d.latency_ms>=TARGET.latencyMs)gaps.push('latency');
  if(enoughChecks&&d.availability_30d<TARGET.availability)gaps.push('availability');
  return {status:!fresh?'STALE':gaps.length?'BELOW_TARGET':!enoughChecks?'PROVISIONAL':'TARGET_MET',
    checked:new Date(checked).toISOString(),rank:d.rank,score:d.score,latencyMs:d.latency_ms,
    tokens:d.tokens,checks:d.checks_30d,availability:enoughChecks?d.availability_30d:null,top30,gaps};
}

export async function selfTest(){
  const now=Date.parse('2026-12-27T12:00:00Z');
  const base={name:NAME,url:ENDPOINT,status:'ok',checked_at:'2026-12-26 04:06 UTC',rank:10,score:100,latency_ms:64,tokens:526,checks_30d:10,availability_30d:1};
  const scenarios=[
    [{},'TARGET_MET'],[{rank:11},'BELOW_TARGET'],[{latency_ms:65},'BELOW_TARGET'],
    [{score:99},'BELOW_TARGET'],[{availability_30d:.99},'BELOW_TARGET'],
    [{checks_30d:6,availability_30d:null},'PROVISIONAL'],
    [{checks_30d:6,availability_30d:1},'PROVISIONAL'],
    [{rank:148,latency_ms:137,checks_30d:6},'BELOW_TARGET'],
    [{checked_at:'2026-12-19 04:06 UTC'},'STALE'],[{status:'down',rank:null},'UNHEALTHY'],
    [{status:'down',checked_at:'2026-12-19 04:06 UTC'},'STALE']
  ];
  for(const [patch,expected] of scenarios)assert.equal(assess({...base,...patch},now).status,expected);
  const invalid=[{name:'other'},{url:'https://example.com'},{checked_at:'broken'},{checked_at:'2026-12-28T00:00:00Z'},
    {rank:0},{rank:30.5},{latency_ms:-1},{tokens:-1},{score:101},{checks_30d:-1},{availability_30d:null},{availability_30d:1.01}];
  for(const patch of invalid)assert.throws(()=>assess({...base,...patch},now));
  assert.equal(assess({...base,checks_30d:6},now).availability,null);
  assert.equal(assess({...base,rank:30,latency_ms:79},now).top30,true);
  assert.equal(assess({...base,rank:31},now).top30,false);
  const goodResponse=()=>new Response(JSON.stringify(base));
  let calls=[];
  const follow=async (url,opts)=>{calls.push([String(url),opts.redirect]);return calls.length===1?new Response(null,{status:302,headers:{location:RANK_URL}}):goodResponse();};
  assert.equal((await fetchObservation(follow,now)).status,'TARGET_MET');
  assert.deepEqual(calls,[[RANK_URL,'manual'],[RANK_URL,'error']]);
  for(const location of ['https://example.invalid/', '/mcp-index/other', '/mcp-index/server.json?name=other','https://user@boternity.com/mcp-index/server.json?name='+encodeURIComponent(NAME)]){
    let attempted=0;
    await assert.rejects(fetchObservation(async()=>{attempted++;return new Response(null,{status:302,headers:{location}})},now),/Unexpected BOTERNITY/);
    assert.equal(attempted,1);
  }
  await assert.rejects(fetchObservation(async()=>new Response(null,{status:302}),now),/Missing redirect/);
  await assert.rejects(fetchObservation(async()=>new Response('x'.repeat(262145)),now),/too large/);
  console.log('PASS '+(scenarios.length+invalid.length+10)+' offline BOTERNITY target and transport cases');
}

export async function fetchObservation(fetchFn=fetch,now=Date.now()){
  const signal=AbortSignal.timeout(12000);
  let response=await fetchFn(RANK_URL,{signal,redirect:'manual'});
  if([301,302,303,307,308].includes(response.status)){
    const location=response.headers.get('location');
    if(!location)throw Error('Missing redirect location');
    const target=new URL(location,RANK_URL);
    const expected=new URL(RANK_URL);
    if(target.origin!==expected.origin||target.username||target.password||target.hash||
       target.pathname!==expected.pathname||target.searchParams.getAll('name').length!==1||
       target.searchParams.get('name')!==NAME||[...target.searchParams.keys()].some(k=>k!=='name'))
      throw Error('Unexpected BOTERNITY redirect');
    response=await fetchFn(target,{signal,redirect:'error'});

  }
  if(!response.ok)throw Error('BOTERNITY HTTP '+response.status);
  if(!response.body)throw Error('Empty BOTERNITY response');
  const reader=response.body.getReader();let size=0;const chunks=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>262144){await reader.cancel();throw Error('BOTERNITY response too large');}chunks.push(value);}}finally{reader.releaseLock();}
  return assess(JSON.parse(Buffer.concat(chunks).toString('utf8')),now);
}
async function main(){
  if(process.argv.includes('--self-test'))return selfTest();
  const result=await fetchObservation();
  const report='[BOTERNITY]('+RANK_URL+') | '+JSON.stringify(result)+' | Top 10 target <=10; latency <65 ms; Top 30 milestone <=30 and <80 ms';
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,report+'\n');
  console.log(report);
  if(result.status!=='TARGET_MET')console.log('::notice::BOTERNITY '+result.status);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(e=>{console.error('BOTERNITY observation unavailable:',e.message);process.exitCode=1;});
