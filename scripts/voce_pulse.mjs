// VOCE PULSE — read-only monitoring and bounded, review-only distribution proposals.
// No credentials, no outbound publishing, no personal data, no paid inference.
import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const root=new URL("../",import.meta.url);
const read=async p=>JSON.parse(await readFile(new URL(p,root),"utf8"));
const endpoints=[
 {id:"profiles",url:"https://voce.life/voce-connect/catalog.json",check:x=>Array.isArray(x?.profiles)&&x.profiles.length>=80},
 {id:"network",url:"https://voce.life/data/voce-global-agent-network.json",check:x=>x?.configurationCount===800&&x?.target?.countries===157},
 {id:"distribution",url:"https://voce.life/data/voce-agentic-distribution.json",check:x=>Array.isArray(x?.services)&&x.services.length>=3},
 {id:"mcp",url:"https://voce.life/mcp",check:x=>x?.jsonrpc==="2.0"&&x.id===1&&x.result?.serverInfo?.name==="voce-public-research"&&typeof x.result?.protocolVersion==="string"&&x.result.protocolVersion.length>0&&!x.error}
];
// One request per endpoint: bounded, read-only synthetic observation; no provider calls.
const MAX_BODY=1024*1024;
const latencyMs=start=>Math.round((performance.now()-start)*100)/100;
async function readProbeResponse(response, endpoint){
 if(!response.body)throw new Error("empty-body");
 const reader=response.body.getReader(), decoder=new TextDecoder();
 const sse=endpoint.id==="mcp"&&/^text\/event-stream(?:;|$)/i.test(response.headers.get("content-type")??"");
 let size=0, text="";
 try{
  while(true){
   const {value,done}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>MAX_BODY)throw new Error("response-too-large");
   text+=decoder.decode(value,{stream:true});
   if(sse){
    // EventSource permits CRLF, LF or CR. Wait for a complete event and join data lines.
    const normalized=text.replace(/\r\n|\r/g,"\n");
    const events=normalized.split("\n\n");
    for(const event of events.slice(0,-1)){
     const data=event.split("\n").filter(line=>line.startsWith("data:")).map(line=>line.slice(5).replace(/^ /,"")).join("\n");
     if(!data)continue;
     let payload;try{payload=JSON.parse(data);}catch{continue;}
     if(payload?.id===1)return payload;
    }
   }
  }
  text+=decoder.decode();
  if(sse)throw new Error("missing-mcp-response");
  return JSON.parse(text);
 }finally{void reader.cancel().catch(()=>{});}
}
export async function probe(fetcher=fetch){
 return Promise.all(endpoints.map(async e=>{
  const start=performance.now();
  const base={id:e.id,url:e.url,probe:e.id==="mcp"?"mcp-initialize":"json-contract"};
  let httpStatus=null;
  try{
   const options={redirect:"error",signal:AbortSignal.timeout(12000),headers:{accept:"application/json"}};
   if(e.id==="mcp"){options.method="POST";options.headers["content-type"]="application/json";options.headers.accept="application/json, text/event-stream";options.body=JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"voce-pulse",version:"1.0.0"}}});}
   const r=await fetcher(e.url,options);httpStatus=r.status;
   if(!r.ok){void r.body?.cancel().catch(()=>{});return {...base,status:"unavailable",httpStatus,latencyMs:latencyMs(start),failure:"http-status"};}
   const x=await readProbeResponse(r,e);
   const valid=e.check(x);
   return {...base,status:valid?"verified-response":"unexpected-response",httpStatus,latencyMs:latencyMs(start),failure:valid?null:"contract-mismatch"};
  }catch(error){
   const allowed=["empty-body","response-too-large","missing-mcp-response"];
   const failure=allowed.includes(error?.message)?error.message:error?.name==="TimeoutError"||error?.name==="AbortError"?"timeout":error instanceof SyntaxError?"invalid-json":"transport-or-decode";
   return {...base,status:"unavailable-or-invalid",httpStatus,latencyMs:latencyMs(start),failure};
  }
 }));
}
// Sample denominators are explicit; never represent one run as time-based availability.
export function summarizeHealth(probes){
 const expected=endpoints.map(e=>e.id), ids=new Set(expected);
 assert(probes.every(p=>ids.has(p.id)),"Unexpected probe ID");
 assert.equal(new Set(probes.map(p=>p.id)).size,probes.length,"Duplicate probe ID");
 const good=probes.filter(p=>p.status==="verified-response").length;
 const observed=probes.length;
 return {schema:"voce.pulse.observability.v1",vantage:"single hosted runner; region not inferred",expected:expected.length,observed,successful:good,failed:observed-good,missing:expected.length-observed,sampleSuccessRatio:observed?good/observed:null,latencyMetric:"one end-to-end request per service; not throughput or p95",rolling28DayAvailability:null,rolling28DayP95Ms:null,historyStatus:"not aggregated; do not infer uptime or rank from this sample",sloTarget:{windowDays:28,availabilityRatio:0.999,status:"proposed target; unassessed"},run:{commit:/^[a-f0-9]{40}$/.test(process.env.GITHUB_SHA??"")?process.env.GITHUB_SHA:null,runId:/^\d+$/.test(process.env.GITHUB_RUN_ID??"")?process.env.GITHUB_RUN_ID:null}};
}
// Inventory is a self-reported historical register, not authenticated runtime evidence.
export function reconcileRegistry(registry,slots,now){
 const validSlots=new Set(slots.map(s=>s.id)), records=registry?.agents;
 if(!Array.isArray(records))return {status:"registry-unavailable",records:null,distinctMatchedSlots:null,activeVerified:null,countriesVerified:null};
 const seen=new Set(), matched=new Set(), historical=new Set();
 let rejected=0, stale=0;
 for(const record of records){
  const observed=Date.parse(record?.observedAt??"");
  if(typeof record?.id!=="string"||!record.id||seen.has(record.id)||!validSlots.has(record.slotId)||!Number.isFinite(observed)||observed>now.getTime()){
   rejected++;continue;
  }
  seen.add(record.id);matched.add(record.slotId);
  if(now.getTime()-observed>86400000)stale++;
  if(record.status==="verified_ephemeral_execution"&&/^sha256:[a-f0-9]{64}$/.test(record.evidence?.artifactDigest??"")&&/^https:\/\/github\.com\/voceassociation\/github\/actions\/runs\/\d+$/.test(record.evidence?.run??""))historical.add(record.slotId);
 }
 return {status:"declared-history-only; authenticated runtime receipts absent",records:records.length,acceptedRecords:seen.size,rejectedRecords:rejected,distinctMatchedSlots:matched.size,historicalEphemeralSlots:historical.size,recordsOlderThan24h:stale,activeVerified:null,countriesVerified:null};
}
export function buildReport(network,distribution,linkedin,probes,now=new Date(),registry=null){
 assert.equal(network.profileIds.length,80);assert.equal(network.cohorts.length,10);
 const slots=network.cohorts.flatMap(c=>network.profileIds.map(p=>({id:c.id+"--"+p,region:c.id,state:"configured",liveRuntime:"unverified",publication:"unverified"})));
 assert.equal(new Set(slots.map(s=>s.id)).size,800);
 assert.equal(network.configurationCount,800);
 const ok=new Set(probes.filter(p=>p.status==="verified-response").map(p=>p.id));
 const serviceProbe={"public-research":"mcp","agent-profiles":"profiles","global-network":"network"};
 const date=now.toISOString().slice(0,10);
 // Rotate a maximum of three regional proposals each day; stable keys across hourly runs.
 // This is a candidate list, not a publish command. The coordinator checks its persistent
 // receipt history, actual permissions and editorial rights before acting on any candidate.
 const offset=Math.floor(now.getTime()/86400000)*3%network.cohorts.length;
 const candidates=[];
 for(let j=0;j<3;j++){
  const cohort=network.cohorts[(offset+j)%network.cohorts.length];
  const service=distribution.services.filter(s=>ok.has(serviceProbe[s.id]))[0];
  if(!service)continue;
  const key=createHash("sha256").update([cohort.id,service.id,service.passport.gitBlobSha].join("|")).digest("hex");
  candidates.push({key,region:cohort.id,service:service.id,canonicalUrl:service.guide,resourceUrl:service.url,language:cohort.languages[0],state:"draft-review-only",require:["check prior published receipts for key and channel","verify audience relevance and source rights","verify authorisation and language quality","record actual publication URL or precise blocker"]});
 }
 // Deterministic mission envelopes for the existing authorised coordinator.
 // These are not dispatch receipts; no runtime identity or release authority is inferred.
 const day=Math.floor(now.getTime()/86400000);
 const start=((day*3)%slots.length+slots.length)%slots.length;
 const missions=Array.from({length:3},(_,i)=>{
  const slot=slots[(start+i)%slots.length];
  const candidate=candidates.find(c=>c.region===slot.region);
  const missionId=createHash("sha256").update(JSON.stringify(["voce.pulse.mission.v1",date,slot.id])).digest("hex");
  return {missionId,slotId:slot.id,region:slot.region,state:"awaiting-authorised-coordinator",candidateKey:candidate?.key??null,expiresAt:new Date((day+1)*86400000).toISOString(),requiredEvidence:["authenticated runtime identity","authorised scope","directive digest","mission-bound receipt","validated output digest"],dispatchEnabled:false};
 });
 const controlPlane={schema:"voce.pulse.control-plane.v1",mode:"review-only",missions,dispatchEnabled:false,verifiedExecutions:null,releaseAuthority:"none; native CI for internal VOCE, ARGOS for client operations",blockers:["authenticated runtime receipts unavailable","persistent transactional claim store not verified"],nextAction:"reconcile authorised runtime and persistent receipts before dispatch"};
 return {controlPlane,observability:summarizeHealth(probes),runtimeEvidence:reconcileRegistry(registry,slots,now),schema:"voce.pulse.v1",generatedAt:now.toISOString(),scope:"one monitoring vantage point; no regional uptime or live agent fleet inferred",targets:{configurations:800,countries:157},counts:{configured:slots.length,liveRuntimeVerified:null,externalPublicationsVerified:null,adoptionVerified:null},health:probes,slots,distribution:{date,candidates,publicationEnabled:false,linkedinSourceGate:linkedin.state??"unknown",linkedinVerifiedSourceCount:Array.isArray(linkedin.posts)?linkedin.posts.length:null},policy:{additionalPaidServices:false,automaticOutbound:false,duplicateKeyScope:"region/service/source revision; persistent receipt check required before publication",socialWorkflow:"existing authorised VOCE syndication only"}};
}
async function main(){
 const network=await read("data/voce-global-agent-network.json");
 const distribution=await read("data/voce-agentic-distribution.json");
 const linkedin=await read("data/syndication/linkedin-verified-queue.json");
 const registry=await read("pulse/registry.json");
 if(process.argv[2]==="--self-test"){
  const good=endpoints.map(e=>({id:e.id,status:"verified-response"}));
  const date=new Date("2026-12-08T12:00:00Z");
  const a=buildReport(network,distribution,linkedin,good,date);
  assert.equal(a.controlPlane.missions.length,3);
  assert.equal(new Set(a.controlPlane.missions.map(m=>m.slotId)).size,3);
  assert(a.controlPlane.missions.every(m=>!m.dispatchEnabled));
  assert.deepEqual(a.controlPlane.missions,buildReport(network,distribution,linkedin,good,new Date("2026-12-08T13:00:00Z")).controlPlane.missions);
  assert.equal(a.counts.configured,800);assert.equal(a.counts.liveRuntimeVerified,null);
  assert.equal(a.distribution.candidates.length,3);
  assert.equal(a.distribution.publicationEnabled,false);
  assert.equal(new Set(a.distribution.candidates.map(c=>c.key)).size,3);
  assert.deepEqual(a.distribution.candidates,buildReport(network,distribution,linkedin,good,new Date("2026-12-08T13:00:00Z")).distribution.candidates);
  assert.equal(buildReport(network,distribution,linkedin,[],date).distribution.candidates.length,0);
  assert.throws(()=>buildReport({...network,profileIds:[...network.profileIds.slice(0,79),network.profileIds[0]]},distribution,linkedin,good,date));
  const mock=await probe(async()=>new Response(JSON.stringify({wrong:true}),{status:200}));
  assert(mock.every(p=>p.status==="unexpected-response"));
  assert(mock.every(p=>Number.isFinite(p.latencyMs)&&p.latencyMs>=0&&p.failure==="contract-mismatch"));
  const mcp={jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-11-25",serverInfo:{name:"voce-public-research"}}};
  const stream=await probe(async url=>url.endsWith("/mcp")?new Response("event: message\r\ndata: "+JSON.stringify(mcp)+"\r\n\r\n",{headers:{"content-type":"text/event-stream"}}):new Response("{}",{status:503}));
  assert.equal(stream.find(p=>p.id==="mcp").status,"verified-response");
  assert.equal(summarizeHealth(stream).sampleSuccessRatio,0.25);
  assert.equal(summarizeHealth(stream).rolling28DayAvailability,null);
  assert.equal(summarizeHealth([]).sampleSuccessRatio,null);
  assert.throws(()=>summarizeHealth([stream[0],stream[0]]));
  const incomplete=await probe(async url=>new Response(JSON.stringify({...mcp,result:{serverInfo:{name:"voce-public-research"}}})));
  assert.equal(incomplete.find(p=>p.id==="mcp").status,"unexpected-response");
  const malformed=await probe(async()=>new Response("{"));
  assert(malformed.every(p=>p.failure==="invalid-json"));
  const oversized=await probe(async()=>new Response("x".repeat(MAX_BODY+1)));
  assert(oversized.every(p=>p.failure==="response-too-large"));
  const rec={id:"test",slotId:a.slots[0].id,observedAt:"2026-12-01T00:00:00Z",status:"verified_ephemeral_execution",evidence:{artifactDigest:"sha256:"+"a".repeat(64),run:"https://github.com/voceassociation/github/actions/runs/1"}};
  const coverage=reconcileRegistry({agents:[rec,rec,{...rec,id:"orphan",slotId:"missing"},{...rec,id:"future",observedAt:"2027-01-01T00:00:00Z"}]},a.slots,date);
  assert.equal(coverage.records,4);assert.equal(coverage.rejectedRecords,3);assert.equal(coverage.historicalEphemeralSlots,1);assert.equal(coverage.recordsOlderThan24h,1);assert.equal(coverage.activeVerified,null);assert.equal(coverage.countriesVerified,null);
  console.log("PASS: latency, JSON/SSE contracts, bounded response, sample denominator, historical receipt reconciliation; no unverified activity or availability inferred.");
  console.log("PASS: 800 unique slots, unknown runtime preserved, bounded deterministic drafts, unavailable services excluded, duplicate slots rejected, invalid endpoint responses rejected.");
  return;
 }
 const report=buildReport(network,distribution,linkedin,await probe(),new Date(),registry);
 await writeFile("voce-pulse-report.json",JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({generatedAt:report.generatedAt,counts:report.counts,controlPlane:report.controlPlane,observability:report.observability,runtimeEvidence:report.runtimeEvidence,health:report.health,candidates:report.distribution.candidates.length,linkedinSourceGate:report.distribution.linkedinSourceGate},null,2));
 if(report.health.some(p=>p.status!=="verified-response"))process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
