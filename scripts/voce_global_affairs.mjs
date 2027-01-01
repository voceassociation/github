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
export function frontierBrief(catalog,region,day,track){
 if(!catalog||!["visibility","technology","cooperation","research"].includes(track))return null;
 assert.equal(catalog.schema,"voce.vertical-commercial-catalog.v1");
 assert.equal(catalog.commercialPricing.state,"owner-approved-indicative");
 assert.equal(catalog.distribution.automaticPublish,false);
 assert.equal(catalog.distribution.additionalBudgetEUR,0);
 const priorities=catalog.distribution.regionalPriorities[region];
 if(!priorities?.length)return null;
 const id=priorities[day%priorities.length], product=catalog.products.find(p=>p.id===id);
 assert(product);
 const packages=catalog.commercialPricing.packages.filter(p=>product.packageIds.includes(p.id));
 assert.equal(packages.length,product.packageIds.length);
 return {id:hash(["frontier-v1",region,track,id].join("|")),product:id,scope:product.scope,deliverable:product.initialDeliverable,pricing:packages,source:catalog.distribution.publicSource,canonicalTarget:product.discoveryTarget,channels:catalog.distribution.channels,callToAction:"Request a scoped assessment via the existing VOCE contact route after verifying it live",status:"review-only; verify live destination before publication",automaticSend:false};
}
export function allocate(pulse,network,distribution,now=new Date(),catalog=null){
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
  const frontier=frontierBrief(catalog,c.id,day,track);
  tasks.push({id:hash([c.id,s.id,s.passport.gitBlobSha,track].join("|")),region:c.id,language:c.languages[0],track,slotIds:assignees,source:s.guide,service:s.id,brief:t.brief,status:"proposed-unassigned-runtime",required:["Confirm current service and source rights","Verify suitable audience, access and language","Check persistent receipts and platform limits","Obtain applicable editorial or institutional authorisation","Record verifiable outcome or blocker"],automaticSend:false,...(frontier?{frontier}: {})});
 }
 return {schema:"voce.global-affairs.v1",generatedAt:now.toISOString(),target:{configurations:800,countries:157},scope:"Draft work proposals only; no active agent, partner, publication or reach inferred.",tracks:Object.keys(tracks),tasks,delivery:{enabled:false,mode:"existing authorised workflows and institutional review",politicalInfluence:false,paidAdvertising:false,unsolicitedBulkOutreach:false},metrics:{publishedVerified:null,cooperationVerified:null,externalAdoptionVerified:null},blockers:{linkedin:pulse.distribution.linkedinSourceGate,activeWorkers:"unverified",persistentReceipts:"must be checked by authorised coordinator"}};
}
const network=await load("data/voce-global-agent-network.json"), distribution=await load("data/voce-agentic-distribution.json"), catalog=await load("predictive-intelligence/health-industry-robotics-catalog.json");
if(process.argv[2]==="--self-test"){
 const now=new Date("2026-12-08T12:00:00Z");
 const slots=network.cohorts.flatMap(c=>network.profileIds.map(p=>({id:c.id+"--"+p})));
 const p={schema:"voce.pulse.v1",generatedAt:now.toISOString(),counts:{configured:800},slots,health:[{id:"mcp",status:"verified-response"}],distribution:{candidates:network.cohorts.slice(0,3).map(c=>({region:c.id,service:"public-research",state:"draft-review-only"}))}};
 const r=allocate(p,network,distribution,now,catalog);
 assert.equal(r.tasks.length,3);assert.equal(new Set(r.tasks.map(t=>t.id)).size,3);
 assert(r.tasks.every(t=>!t.automaticSend&&t.slotIds.every(id=>slots.some(s=>s.id===id))));
 assert.deepEqual(r.tasks,allocate(p,network,distribution,now,catalog).tasks);
 assert.equal(allocate({...p,health:[]},network,distribution,now).tasks.length,0);
 assert.throws(()=>allocate(p,network,distribution,new Date(now.getTime()+7200001)));
 assert.equal(r.metrics.publishedVerified,null);assert.equal(r.delivery.enabled,false);
 for(const c of network.cohorts){
  const observed=new Set();
  for(let d=0;d<10;d++){const b=frontierBrief(catalog,c.id,d,"visibility");assert(b&&!b.automaticSend&&b.pricing.some(p=>p.id==="public-demo"));observed.add(b.product);}
  assert.deepEqual([...observed].sort(),[...catalog.distribution.regionalPriorities[c.id]].sort());
 }
 assert.equal(frontierBrief(catalog,"unknown",0,"visibility"),null);
 assert.equal(frontierBrief(catalog,network.cohorts[0].id,0,"growth"),null);
 assert(r.tasks.some(t=>t.frontier));
 console.log("PASS: regional role allocation, deterministic duplicate keys, health and freshness gates, no automatic delivery.");
}else{
 const report=allocate(await load("voce-pulse-report.json"),network,distribution,new Date(),catalog);
 await writeFile("voce-global-affairs-report.json",JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({tracks:report.tracks,proposals:report.tasks.length,delivery:report.delivery,blockers:report.blockers},null,2));
}
