// VOCE Global Affairs & Amplification — regional work allocation, not a publishing bot.
import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const load=async p=>JSON.parse(await readFile(p,"utf8"));
const tracks={
  visibility:{roles:["brand-guardian","content-creator","language-translator","content-quality-editor"],brief:"Prepare a factual, culturally appropriate public explainer for an authorised VOCE channel."},
  technology:{roles:["documentation-engineer","api-documenter","dx-engineer","technical-writer"],brief:"Prepare a reproducible integration example or useful technical contribution for an eligible developer community."},
  research:{roles:["evidence-collector","statistician","technical-writer"],brief:"Identify an eligible public scientific call or repository; prepare a source-linked contribution for scientific review."},
  cooperation:{roles:["market-researcher","business-analyst","executive-summary-generator"],brief:"Identify an organisation with a documented relevant need and a public cooperation channel; prepare an institutional cooperation brief, not unsolicited messages."},
  growth:{roles:["analytics-reporter","data-analyst","cohort-analysis"],brief:"Evaluate real, authorised aggregate adoption and referral evidence; identify one actionable improvement without tracking individuals."}
};
const hash=s=>createHash("sha256").update(s).digest("hex");
export function allocate(pulse,network,distribution,now=new Date()){
 assert.equal(pulse.schema,"voce.pulse.v1");
 assert.equal(network.configurationCount,800);
 assert.equal(pulse.counts.configured,800);
 const age=now.getTime()-Date.parse(pulse.generatedAt);
 assert(Number.isFinite(age)&&age>=0&&age<=7200000,"Fresh PULSE report required");
 const slots=new Set(pulse.slots.map(s=>s.id));
 assert.equal(slots.size,800);
 const verified=new Set(pulse.health.filter(h=>h.status==="verified-response").map(h=>h.id));
 const serviceProbe={"public-research":"mcp","agent-profiles":"profiles","global-network":"network"};
 const serviceById=new Map(distribution.services.map(s=>[s.id,s]));
 const cohorts=new Map(network.cohorts.map(c=>[c.id,c]));
 const day=Math.floor(now.getTime()/86400000);
 const kinds=Object.keys(tracks);
 const tasks=[];
 for(const [i,candidate] of pulse.distribution.candidates.slice(0,3).entries()){
  const c=cohorts.get(candidate.region),s=serviceById.get(candidate.service);
  if(!c||!s||!verified.has(serviceProbe[s.id])||candidate.state!=="draft-review-only")continue;
  const track=kinds[(day+i)%kinds.length],t=tracks[track];
  const assignees=t.roles.map(role=>c.id+"--"+role).filter(id=>slots.has(id));
  if(!assignees.length)continue;
  tasks.push({id:hash([c.id,s.id,s.passport.gitBlobSha,track].join("|")),region:c.id,language:c.languages[0],track,slotIds:assignees,source:s.guide,service:s.id,brief:t.brief,status:"proposed-unassigned-runtime",required:["Confirm current service and source rights","Verify suitable audience, access and language","Check persistent receipts and platform limits","Obtain applicable editorial or institutional authorisation","Record verifiable outcome or blocker"],automaticSend:false});
 }
 return {schema:"voce.global-affairs.v1",generatedAt:now.toISOString(),target:{configurations:800,countries:157},scope:"Draft work proposals only; no active agent, partner, publication or reach inferred.",tracks:Object.keys(tracks),tasks,delivery:{enabled:false,mode:"existing authorised workflows and institutional review",politicalInfluence:false,paidAdvertising:false,unsolicitedBulkOutreach:false},metrics:{publishedVerified:null,cooperationVerified:null,externalAdoptionVerified:null},blockers:{linkedin:pulse.distribution.linkedinSourceGate,activeWorkers:"unverified",persistentReceipts:"must be checked by authorised coordinator"}};
}
const network=await load("data/voce-global-agent-network.json"), distribution=await load("data/voce-agentic-distribution.json");
if(process.argv[2]==="--self-test"){
 const now=new Date("2026-12-08T12:00:00Z");
 const slots=network.cohorts.flatMap(c=>network.profileIds.map(p=>({id:c.id+"--"+p})));
 const p={schema:"voce.pulse.v1",generatedAt:now.toISOString(),counts:{configured:800},slots,health:[{id:"mcp",status:"verified-response"}],distribution:{candidates:network.cohorts.slice(0,3).map(c=>({region:c.id,service:"public-research",state:"draft-review-only"}))}};
 const r=allocate(p,network,distribution,now);
 assert.equal(r.tasks.length,3);assert.equal(new Set(r.tasks.map(t=>t.id)).size,3);
 assert(r.tasks.every(t=>!t.automaticSend&&t.slotIds.every(id=>slots.some(s=>s.id===id))));
 assert.deepEqual(r.tasks,allocate(p,network,distribution,now).tasks);
 assert.equal(allocate({...p,health:[]},network,distribution,now).tasks.length,0);
 assert.throws(()=>allocate(p,network,distribution,new Date(now.getTime()+7200001)));
 assert.equal(r.metrics.publishedVerified,null);assert.equal(r.delivery.enabled,false);
 console.log("PASS: regional role allocation, deterministic duplicate keys, health and freshness gates, no automatic delivery.");
}else{
 const report=allocate(await load("voce-pulse-report.json"),network,distribution);
 await writeFile("voce-global-affairs-report.json",JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({tracks:report.tracks,proposals:report.tasks.length,delivery:report.delivery,blockers:report.blockers},null,2));
}
