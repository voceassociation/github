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
 {id:"mcp",url:"https://voce.life/mcp",check:x=>x?.jsonrpc==="2.0"&&x.id===1&&x.result?.serverInfo?.name==="voce-public-research"}
];
export async function probe(fetcher=fetch){
 return Promise.all(endpoints.map(async e=>{
  try{
   const options={redirect:"error",signal:AbortSignal.timeout(12000),headers:{accept:"application/json"}};
   if(e.id==="mcp"){options.method="POST";options.headers["content-type"]="application/json";options.headers.accept="application/json, text/event-stream";options.body=JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"voce-pulse",version:"1.0.0"}}});}
   const r=await fetcher(e.url,options);
   if(!r.ok)return {id:e.id,url:e.url,status:"unavailable",httpStatus:r.status};
   const reader=r.body.getReader();let size=0;const chunks=[];
   try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024*1024)throw Error("Response too large");chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
   const x=JSON.parse(Buffer.concat(chunks).toString("utf8"));
   return {id:e.id,url:e.url,status:e.check(x)?"verified-response":"unexpected-response",httpStatus:r.status};
  }catch{return {id:e.id,url:e.url,status:"unavailable-or-invalid"};}
 }));
}
export function buildReport(network,distribution,linkedin,probes,now=new Date()){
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
 const controlPlane={schema:"voce.pulse.control-plane.v1",mode:"review-only",missions,dispatchEnabled:false,verifiedExecutions:null,releaseAuthority:"ARGOS",blockers:["authenticated runtime receipts unavailable","persistent transactional claim store not verified"],nextAction:"reconcile authorised runtime and persistent receipts before dispatch"};
 return {controlPlane,schema:"voce.pulse.v1",generatedAt:now.toISOString(),scope:"one monitoring vantage point; no regional uptime or live agent fleet inferred",targets:{configurations:800,countries:157},counts:{configured:slots.length,liveRuntimeVerified:null,externalPublicationsVerified:null,adoptionVerified:null},health:probes,slots,distribution:{date,candidates,publicationEnabled:false,linkedinSourceGate:linkedin.state??"unknown",linkedinVerifiedSourceCount:Array.isArray(linkedin.posts)?linkedin.posts.length:null},policy:{additionalPaidServices:false,automaticOutbound:false,duplicateKeyScope:"region/service/source revision; persistent receipt check required before publication",socialWorkflow:"existing authorised VOCE syndication only"}};
}
async function main(){
 const network=await read("data/voce-global-agent-network.json");
 const distribution=await read("data/voce-agentic-distribution.json");
 const linkedin=await read("data/syndication/linkedin-verified-queue.json");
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
  console.log("PASS: 800 unique slots, unknown runtime preserved, bounded deterministic drafts, unavailable services excluded, duplicate slots rejected, invalid endpoint responses rejected.");
  return;
 }
 const report=buildReport(network,distribution,linkedin,await probe());
 await writeFile("voce-pulse-report.json",JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({generatedAt:report.generatedAt,counts:report.counts,controlPlane:report.controlPlane,health:report.health,candidates:report.distribution.candidates.length,linkedinSourceGate:report.distribution.linkedinSourceGate},null,2));
 if(report.health.some(p=>p.status!=="verified-response"))process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
