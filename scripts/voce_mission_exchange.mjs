// VOCE Mission Exchange v1: deterministic public/synthetic challenge intake.
// Operator-local execution only. No remote dispatch, public uploads, payments or personal data.
import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const load=async p=>JSON.parse(await readFile(p,"utf8"));
const sha=x=>createHash("sha256").update(x).digest("hex");
const tracks={
 "service-discovery":{profile:"api-documenter",accept:"Return the exact sorted list of matching service IDs."},
 "regional-routing":{profile:"workflow-optimizer",accept:"Return the exact sorted list of eligible regional cohort IDs."},
 "impact-accessibility":{profile:"accessibility-auditor",accept:"Return the exact sorted list of missing accessibility requirements."}
};
export function plan(m,network){
 assert(m&&typeof m==="object"&&!Array.isArray(m));
 assert.deepEqual(Object.keys(m).sort(),["dataClass","id","input","language","region","track"]);
 assert(/^[a-z0-9-]{1,80}$/.test(m.id));assert.equal(m.dataClass,"synthetic");
 assert(Object.hasOwn(tracks,m.track));
 const c=network.cohorts.find(x=>x.id===m.region);assert(c?.languages.includes(m.language));
 const role=tracks[m.track].profile;assert(network.profileIds.includes(role));
 assert(m.input&&typeof m.input==="object");
 if(m.track==="service-discovery"){assert.deepEqual(Object.keys(m.input),["capability"]);assert(["research-citations","developer-integration","regional-configuration","unrelated-request"].includes(m.input.capability));}
 if(m.track==="regional-routing"){assert.deepEqual(Object.keys(m.input),["language"]);assert(network.cohorts.some(c=>c.languages.includes(m.input.language)));}
 if(m.track==="impact-accessibility"){assert.deepEqual(Object.keys(m.input).sort(),["available","required"]);for(const key of ["available","required"]){assert(Array.isArray(m.input[key])&&m.input[key].length<=4);assert(m.input[key].every(x=>["captions","transcript","alt-text","keyboard-navigation"].includes(x)));assert.equal(new Set(m.input[key]).size,m.input[key].length);}}
 return {missionId:m.id,missionHash:sha(JSON.stringify(m)),candidateSlot:c.id+"--"+role,track:m.track,acceptance:tracks[m.track].accept,status:"planned-not-dispatched",externalActions:false};
}
export function baseline(m,network,services){
 plan(m,network);
 if(m.track==="service-discovery")return services.services.filter(s=>s.capabilities.includes(m.input.capability)).map(s=>s.id).sort();
 if(m.track==="regional-routing")return network.cohorts.filter(c=>c.languages.includes(m.input.language)).map(c=>c.id).sort();
 return m.input.required.filter(x=>!m.input.available.includes(x)).sort();
}
// Evaluator accepts only a bounded JSON array of distinct IDs from the candidate.
export function evaluate(expected,answer){
 const valid=Array.isArray(answer)&&answer.length<=80&&answer.every(x=>typeof x==="string"&&/^[a-z0-9-]{1,80}$/.test(x))&&new Set(answer).size===answer.length;
 const passed=valid&&JSON.stringify(answer)===JSON.stringify(expected);
 return {passed,criterion:"exact sorted JSON array",expectedCount:expected.length,observedCount:valid?answer.length:null};
}
const network=await load("data/voce-global-agent-network.json"),services=await load("data/voce-agentic-distribution.json");
const fixtures=await load("tests/fixtures/voce-missions.json");
const expected=[
 ["public-research"],
 ["agent-profiles","global-network"],
 [],
 ["africa-east-south","africa-north-west","europe-balkans","gcc-mena","latin-america-caribbean","north-america","south-asia","southeast-asia-oceania"],
 ["captions","keyboard-navigation"]
];
if(process.argv[2]==="--self-test"){
 assert.equal(fixtures.length,expected.length);
 const records=fixtures.map((m,i)=>{
  const p=plan(m,network),start=performance.now(),answer=baseline(m,network,services);
  const elapsedMs=performance.now()-start;
  const result=evaluate(expected[i],answer);assert(result.passed);
  return {...p,status:"baseline-evaluated",engine:"deterministic-node",engineVersion:process.version,elapsedMs,result,modelInference:false};
 });
 assert(!evaluate(["public-research"],["unrelated"]).passed);
 assert(!evaluate([],{}).passed);assert(!evaluate(["a"],["a","a"]).passed);
 assert.throws(()=>plan({...fixtures[0],dataClass:"private"},network));
 assert.throws(()=>plan({...fixtures[0],input:{capability:"research-citations",secret:"x"}},network));
 assert.throws(()=>plan({...fixtures[0],region:"unknown"},network));
 await writeFile("voce-mission-evidence.json",JSON.stringify({schema:"voce.proof-of-intelligence.v1",scope:"Synthetic fixed fixtures; deterministic baseline only; no model superiority, partner or scientific claim.",generatedAt:new Date().toISOString(),records,passed:records.length},null,2)+"\n");
 console.log("PASS: "+records.length+" fixed expected-answer baseline missions; six rejection checks; evidence generated.");
}else if(process.argv[2]==="plan"){
 console.log(JSON.stringify(plan(await load(process.argv[3]),network),null,2));
}else if(process.argv[2]==="evaluate"){
 const m=await load(process.argv[3]),answer=await load(process.argv[4]);
 console.log(JSON.stringify({plan:plan(m,network),result:evaluate(baseline(m,network,services),answer),modelIdentityVerified:false},null,2));
}else throw Error("Use --self-test, plan MISSION.json or evaluate MISSION.json ANSWER.json");
