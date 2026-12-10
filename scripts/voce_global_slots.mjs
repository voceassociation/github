// VOCE regional slot coordinator: extends the existing profile runner, not an external deployment.
// No network or provider credentials in this module. The existing Python runner uses loopback only.
import {readFile} from "node:fs/promises";
import {evaluate as evaluateQuantum} from "./voce_quantum_eval.mjs";
import {routeQuantum} from "./voce_quantum_gateway.mjs";
import {spawnSync} from "node:child_process";
import {fileURLToPath, pathToFileURL} from "node:url";
export const cohorts=[
  {
    "id": "africa-north-west",
    "languages": [
      "ar",
      "fr",
      "en",
      "pt"
    ]
  },
  {
    "id": "africa-east-south",
    "languages": [
      "en",
      "sw",
      "am",
      "pt"
    ]
  },
  {
    "id": "gcc-mena",
    "languages": [
      "ar",
      "en"
    ]
  },
  {
    "id": "latin-america-caribbean",
    "languages": [
      "es",
      "pt",
      "en",
      "fr"
    ]
  },
  {
    "id": "europe-balkans",
    "languages": [
      "en",
      "fr",
      "it",
      "de",
      "sq",
      "hr",
      "uk",
      "ru"
    ]
  },
  {
    "id": "north-america",
    "languages": [
      "en",
      "fr",
      "es"
    ]
  },
  {
    "id": "china",
    "languages": [
      "zh",
      "yue"
    ]
  },
  {
    "id": "south-asia",
    "languages": [
      "en",
      "hi",
      "bn"
    ]
  },
  {
    "id": "east-asia",
    "languages": [
      "ja",
      "ko",
      "zh"
    ]
  },
  {
    "id": "southeast-asia-oceania",
    "languages": [
      "en",
      "id",
      "vi",
      "th"
    ]
  }
];
export function buildSlots(catalog,cohorts){
 if(!Array.isArray(catalog?.profiles)||catalog.profiles.length!==80)throw Error("Expected pinned 80-profile catalogue; review changes before expansion");
 if(!Array.isArray(cohorts)||cohorts.length!==10)throw Error("Expected ten regional cohorts");
 const profiles=new Set(),regions=new Set();
 for(const p of catalog.profiles){if(!/^[a-z0-9][a-z0-9-]*$/.test(p.id)||profiles.has(p.id)||!p.source||!p.name||!/^[a-f0-9]{64}$/.test(p.sha256))throw Error("Invalid or duplicate profile");profiles.add(p.id);}
 for(const c of cohorts){if(!/^[a-z0-9][a-z0-9-]*$/.test(c.id)||regions.has(c.id)||!Array.isArray(c.languages)||!c.languages.length)throw Error("Invalid or duplicate cohort");regions.add(c.id);}
 return cohorts.flatMap(c=>catalog.profiles.map(p=>({id:c.id+"--"+p.id,profile:p.id,profileDigest:p.sha256,upstream:p.source,region:c.id,languages:[...c.languages],state:"configured-not-running",permissions:["draft-only","public-or-synthetic"],runtime:"operator-authorized-loopback",externalActions:false})));
}
export function selectSlot(slots,id,language){const slot=slots.find(s=>s.id===id);if(!slot)throw Error("Unknown slot");if(!slot.languages.includes(language))throw Error("Language not in cohort plan");return slot;}
export function makeBrief(slot,language,brief,dataClass){if(!["public","synthetic"].includes(dataClass)||typeof brief!=="string"||!brief.trim()||brief.length>10000)throw Error("Invalid brief or data class");return "Regional context: "+slot.region+". Requested language: "+language+". Draft-only research or technical assistance for VOCE. Preserve user intent; verify claims and clearly flag uncertainty. Do not claim affiliation, publication, clinical validation or external actions. No unsolicited promotion, outreach, political influence or personal data. Task:\n"+brief;}
async function main(){
 const catalogue=JSON.parse(await readFile(new URL("../voce-connect/catalog.json",import.meta.url),"utf8"));
 const slots=buildSlots(catalogue,cohorts);
 const [command,id,language,port,model,taskFile,dataClass]=process.argv.slice(2);
 if(command==="quantum-route"){
  const slot=selectSlot(slots,id,language);
  if(!port||!model)throw Error("Use quantum-route SLOT LANGUAGE PROVIDER TASK.json");
  const {stat}=await import("node:fs/promises");
  if((await stat(model)).size>8192)throw Error("Task file exceeds 8192 bytes");
  const result=routeQuantum(port,JSON.parse(await readFile(model,"utf8")));
  console.log(JSON.stringify({slotId:slot.id,slotState:slot.state,...result},null,2));return;
 }
 if(command==="quantum-evaluate"){
  const slot=selectSlot(slots,id,language);
  if(!port)throw Error("Task JSON path required");
  const {stat}=await import("node:fs/promises");
  if((await stat(port)).size>8192)throw Error("Task file exceeds 8192 bytes");
  const result=evaluateQuantum(JSON.parse(await readFile(port,"utf8")));
  console.log(JSON.stringify({slotId:slot.id,slotState:slot.state,...result},null,2));return;
 }
 if(command==="plan"){console.log(JSON.stringify({target:800,countriesTarget:157,countryCoverageVerified:false,profiles:80,cohorts:10,activeCountVerified:null,slots},null,2));return;}
 if(command==="self-test"){
  if(slots.length!==800||new Set(slots.map(s=>s.id)).size!==800||!cohorts.every(c=>slots.filter(s=>s.region===c.id).length===80)||!slots.every(s=>s.state==="configured-not-running"&&!s.externalActions))throw Error("Plan invalid");
  let n=0;for(const op of [()=>selectSlot(slots,"invalid","en"),()=>selectSlot(slots,slots[0].id,"ja"),()=>makeBrief(slots[0],"en","private","private"),()=>buildSlots({profiles:[...catalogue.profiles.slice(0,79),catalogue.profiles[0]]},cohorts)]){try{op()}catch{n++}}
  if(n!==4)throw Error("Negative test failed");
  console.log(JSON.stringify({status:"passed",slots:800,unique:800,cohorts:10,negativeTests:n,scope:"configuration only; no inference or deployment"}));return;
 }
 if(command!=="run")throw Error("Use plan, self-test, quantum-route SLOT LANGUAGE PROVIDER TASK.json, quantum-evaluate SLOT LANGUAGE TASK.json or run SLOT LANGUAGE PORT MODEL TASK_FILE public|synthetic");
 const slot=selectSlot(slots,id,language);
 const p=Number(port);if(!Number.isInteger(p)||p<1||p>65535||!model||!taskFile)throw Error("Explicit authorized local worker and task file required");
 const brief=makeBrief(slot,language,await readFile(taskFile,"utf8"),dataClass);
 const started=Date.now();
 const child=spawnSync(process.env.PYTHON||"python3",[fileURLToPath(new URL("./voce_profile.py",import.meta.url)),slot.profile,"--port",String(p),"--model",model,"--mode","summary","--data-class",dataClass,"--directive-slot",slot.id,"--directive-language",language],{input:brief,encoding:"utf8",timeout:190000,maxBuffer:1024*1024});
 if(child.error||child.status!==0){console.error(JSON.stringify({id,status:"failed",elapsedMs:Date.now()-started,error:"Local worker execution failed; verify operator configuration"}));process.exitCode=1;return;}
 const result=JSON.parse(child.stdout);
 console.log(JSON.stringify({id,region:slot.region,language,status:result.directiveReceipt?.challengeMatched&&result.text?"inference-completed":"inference-returned-ack-or-task-missing",directiveReceipt:result.directiveReceipt??null,elapsedMs:Date.now()-started,model,mode:"summary",qualityVerified:false,externalActions:false,result},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
