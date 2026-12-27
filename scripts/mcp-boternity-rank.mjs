import assert from 'node:assert/strict';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export const TARGET=Object.freeze({rank:30,score:100,latencyMs:80,availability:1,minChecks:10,maxAgeMs:7*86400000});
const NAME='io.github.voceassociation/voce-research';
const ENDPOINT='https://voce.life/mcp';
const URL='https://boternity.com/mcp-index/server.json?name='+encodeURIComponent(NAME);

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
  if(d.rank>TARGET.rank)gaps.push('rank');
  if(d.score<TARGET.score)gaps.push('quality');
  if(d.latency_ms>=TARGET.latencyMs)gaps.push('latency');
  if(enoughChecks&&d.availability_30d<TARGET.availability)gaps.push('availability');
  return {status:!fresh?'STALE':gaps.length?'BELOW_TARGET':!enoughChecks?'PROVISIONAL':'TARGET_MET',
    checked:new Date(checked).toISOString(),rank:d.rank,score:d.score,latencyMs:d.latency_ms,
    tokens:d.tokens,checks:d.checks_30d,availability:enoughChecks?d.availability_30d:null,gaps};
}

export function selfTest(){
  const now=Date.parse('2026-12-27T12:00:00Z');
  const base={name:NAME,url:ENDPOINT,status:'ok',checked_at:'2026-12-26 04:06 UTC',rank:30,score:100,latency_ms:79,tokens:526,checks_30d:10,availability_30d:1};
  const scenarios=[
    [{},'TARGET_MET'],[{rank:31},'BELOW_TARGET'],[{latency_ms:80},'BELOW_TARGET'],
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
  console.log('PASS '+(scenarios.length+invalid.length+1)+' offline BOTERNITY target cases');
}

async function main(){
  if(process.argv.includes('--self-test'))return selfTest();
  const signal=AbortSignal.timeout(12000);
  let response=await fetch(URL,{signal,redirect:'manual'});
  if([301,302,303,307,308].includes(response.status)){
    const location=response.headers.get('location');
    if(!location)throw Error('Missing redirect location');
    const target=new URL(location,URL);
    if(target.origin!==new URL(URL).origin)throw Error('Unexpected BOTERNITY origin');
    response=await fetch(target,{signal,redirect:'error'});
  }
  if(!response.ok)throw Error('BOTERNITY HTTP '+response.status);
  const result=assess(await response.json());
  const report='[BOTERNITY]('+URL+') | '+JSON.stringify(result)+' | rank target <=30; latency <80 ms';
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,report+'\n');
  console.log(report);
  if(result.status!=='TARGET_MET')console.log('::notice::BOTERNITY '+result.status);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(e=>{console.error('BOTERNITY observation unavailable:',e.message);process.exitCode=1;});
