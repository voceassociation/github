import assert from "node:assert/strict";
import {retryPlan} from "./rotation-retry-policy.mjs";
// Reservation state is stored by the coordinator, never supplied by the executor.
export function reserveBatch(registry,state,runId,now){
 assert(typeof runId==="string"&&/^\d{1,20}$/.test(runId),"Invalid run");
 assert(Number.isSafeInteger(now)&&now>=0);
 const prior=state.reservation;
 if(prior&&prior.expiresAt>now){
  assert.equal(prior.runId,runId,"Concurrent reservation");
  assert.equal(prior.revision,state.revision,"Stale reservation");
  return state;
 }
 const slots=retryPlan(registry,state).slots;
 if(!slots.length)return {...state,reservation:null};
 return {...state,reservation:{runId,revision:state.revision,slots,issuedAt:now,expiresAt:now+600000}};
}
export function authorizedBatch(state,runId,now){
 const r=state.reservation;
 assert(r&&r.runId===runId&&r.revision===state.revision&&r.expiresAt>now,"No active reservation");
 return r.slots;
}
