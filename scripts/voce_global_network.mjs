// VOCE global role bridge: opt-in text inference only, not autonomous publishing or clinical execution.
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {randomUUID} from "node:crypto";
import {routeTask} from "./voce_agent_router.mjs";
import {configuredWorkers,makeAdapter,selectWorkers} from "./voce_network.mjs";

export async function loadRoles() {
  const doc=await readFile(new URL("../docs/VOCE-GLOBAL-AGENT-REGISTRY.md",import.meta.url),"utf8");
  const roles=[...doc.matchAll(/^\| (V-\d{3}) \| ([^|]+) \| ([^|]+) \|/gm)]
    .map(([,id,group,role])=>({id,group:group.trim(),role:role.trim()}));
  if(roles.length<80 || new Set(roles.map(r=>r.id)).size!==roles.length) throw Error("Invalid global role registry");
  return roles;
}
export function validateBindings(roles,bindings,workers) {
  if(!bindings || typeof bindings!=="object" || Array.isArray(bindings)) throw Error("Invalid bindings");
  const ids=new Set(roles.map(r=>r.id)), workerIds=new Set(workers.map(w=>w.id));
  for(const [id,b] of Object.entries(bindings)){
    if(!ids.has(id) || !b || !["general","research","coding"].includes(b.kind)
      || !Array.isArray(b.providers) || !b.providers.length || new Set(b.providers).size!==b.providers.length
      || b.providers.some(p=>!workerIds.has(p)) || typeof b.owner!=="string" || !b.owner.trim()
      || typeof b.version!=="string" || !b.version.trim()) throw Error("Invalid role binding: "+id);
    if(b.languages!==undefined && (!Array.isArray(b.languages)||b.languages.some(l=>typeof l!=="string"||!l.trim()))) throw Error("Invalid language binding");
    if(!workers.some(w=>b.providers.includes(w.id)&&w.kinds.includes(b.kind)&&(!b.languages?.length||b.languages.every(l=>w.languages?.includes(l))))) throw Error("No compatible worker: "+id);
  }
  return bindings;
}
export async function dispatchRole({roles,bindings,workers,roleId,task,adapter=makeAdapter}){
  const role=roles.find(r=>r.id===roleId);
  if(!role)throw Error("Unknown role");
  if(!task||!["public","synthetic"].includes(task.dataClass)||typeof task.prompt!=="string"||!task.prompt.trim())throw Error("Invalid public/synthetic task");
  validateBindings(roles,bindings,workers);
  const b=Object.hasOwn(bindings,roleId)?bindings[roleId]:null;
  if(!b)return {roleId,status:"unbound"};
  if(task.kind!==b.kind)throw Error("Task kind conflicts with binding");
  const selected=selectWorkers(workers,{languages:b.languages??[]}).filter(w=>b.providers.includes(w.id)&&w.kinds.includes(b.kind));
  const prompt="VOCE role: "+role.role+". Provide text assistance only. Do not claim external actions, clinical conclusions, or verification not performed.\n"+task.prompt;
  const result=await routeTask({...task,prompt},selected.map(adapter),{allowedProviders:selected.map(w=>w.id),maxCostMicros:0,maxAttempts:2});
  return {roleId,...result};
}
export async function probeRole(config,nonce=randomUUID()){
  const binding=Object.hasOwn(config.bindings,config.roleId)?config.bindings[config.roleId]:null;
  if(!binding)return {roleId:config.roleId,status:"unbound"};
  const result=await dispatchRole({...config,task:{kind:binding.kind,dataClass:"synthetic",prompt:"Connectivity test only. Reply with exactly this token, no quotes or other text: "+nonce}});
  return {roleId:config.roleId,status:result.status==="ok"?(result.text.trim()===nonce?"transport_verified":"response_mismatch"):result.status,provider:result.provider??null,attempts:result.attempts??[],scope:"synthetic text round-trip only; not specialist validation or deployment"};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [mode,roleId,taskFile]=process.argv.slice(2);
  const roles=await loadRoles(), workers=await configuredWorkers();
  const bindings=process.env.VOCE_ROLE_BINDINGS_FILE?JSON.parse(await readFile(process.env.VOCE_ROLE_BINDINGS_FILE,"utf8")):{};
  validateBindings(roles,bindings,workers);
  const config={roles,bindings,workers,roleId};
  if(mode==="status")console.log(JSON.stringify(roles.map(r=>({...r,status:Object.hasOwn(bindings,r.id)?"configured_unverified":"unbound"})),null,2));
  else if(mode==="probe"&&roleId){if(!roles.some(r=>r.id===roleId))throw Error("Unknown role");const result=await probeRole(config);console.log(JSON.stringify(result,null,2));if(result.status!=="transport_verified")process.exitCode=1;}
  else if(mode==="run"&&roleId&&taskFile){const result=await dispatchRole({...config,task:JSON.parse(await readFile(taskFile,"utf8"))});console.log(JSON.stringify(result,null,2));if(result.status!=="ok")process.exitCode=1;}
  else throw Error("Use status, probe ROLE_ID or run ROLE_ID TASK.json");
}
