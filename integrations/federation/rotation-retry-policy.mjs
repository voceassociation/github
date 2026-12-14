import assert from "node:assert/strict";
import {nextBatch} from "./rotation-selector.mjs";
// Pure candidate policy. A trusted coordinator must persist the revision and only
// submit terminal outcomes from actual authenticated attempts, never mere polling.
export const MAX_ATTEMPTS=3;
export function retryPlan(registry,state){
 const all=registry.profileIds.flatMap(p=>registry.cohorts.map(c=>c.id+"--"+p));
 const known=new Set(all);
 const proofs=state.proofs??[];
 const done=new Set(proofs.filter(p=>p.authenticated===true&&p.completedReadBack===true&&/^[a-f0-9]{64}$/.test(p.checkpoint??"")).map(p=>p.slotId));
 const baseline=nextBatch(registry,proofs);
 const failures=state.failures??{};
 for(const [id,n] of Object.entries(failures)){assert(known.has(id));assert(Number.isInteger(n)&&n>=1&&n<=MAX_ATTEMPTS);}
 const quarantined=all.filter(id=>!done.has(id)&&(failures[id]??0)>=MAX_ATTEMPTS);
 const eligible=all.filter(id=>!done.has(id)&&(failures[id]??0)<MAX_ATTEMPTS);
 eligible.sort((a,b)=>(failures[a]??0)-(failures[b]??0));
 return {...baseline,slots:eligible.slice(0,3),quarantined,eligible:eligible.length};
}
export function recordAttempt(registry,state,outcomes,expectedRevision){
 assert(Number.isSafeInteger(state.revision)&&state.revision>=0);
 assert.equal(state.revision,expectedRevision,"Stale revision");
 assert(Array.isArray(outcomes)&&outcomes.length>0&&outcomes.length<=3);
 const selected=new Set(retryPlan(registry,state).slots);
 const seen=new Set(),failures={...state.failures},proofs=[...(state.proofs??[])];
 const failedAttempts={...state.failedAttempts};
 for(const o of outcomes){
  assert(selected.has(o.slotId)&&!seen.has(o.slotId),"Unexpected or duplicate slot");
  seen.add(o.slotId);
  if(o.status==="completed"){
   assert(o.proof?.slotId===o.slotId&&o.proof.authenticated===true&&o.proof.completedReadBack===true&&/^[a-f0-9]{64}$/.test(o.proof.checkpoint??""),"Missing proof");
   proofs.push(o.proof);delete failures[o.slotId];
  }else{
   assert.equal(o.status,"terminal-attempt-failed");
   assert(typeof o.attemptId==="string"&&/^[a-zA-Z0-9_-]{1,128}$/.test(o.attemptId));
   const history=failedAttempts[o.slotId]??[];
   assert(Array.isArray(history)&&history.length===(failures[o.slotId]??0),"Inconsistent attempt history");
   assert(!history.includes(o.attemptId),"Replayed failed attempt");
   failedAttempts[o.slotId]=[...history,o.attemptId];
   failures[o.slotId]=(failures[o.slotId]??0)+1;
  }
 }
 const next={revision:state.revision+1,proofs,failures,failedAttempts};
 retryPlan(registry,next);
 return next;
}
