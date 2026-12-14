import assert from "node:assert/strict";
import {nextBatch} from "./rotation-selector.mjs";
import {retryPlan} from "./rotation-retry-policy.mjs";
import {authorizedBatch} from "./rotation-reservation.mjs";
import {readRotationProofs} from "./rotation-proof-reader.mjs";
// Read-only preflight. Prior proofs must come from verified durable storage.
// Never treat this plan as a claim or completed mission.
export async function rotationPreflight(request,registry,priorProofs=[]){
 const initial=nextBatch(registry,priorProofs);
 if(!initial.slots.length)return {...initial,dispatchAuthorized:false};
 const scanned=await readRotationProofs(request,initial.slots);
 const plan=nextBatch(registry,[...priorProofs,...scanned.completed]);
 const checked=new Set(scanned.unresolved);
 const slots=plan.slots.filter(id=>checked.has(id));
 assert(slots.length<=3);
 return {...plan,slots,observedCompleted:scanned.completed,dispatchAuthorized:false,
   needsFurtherScan:slots.length<plan.slots.length};
}

 // Authenticated live path: the coordinator is authoritative; the shadow planner above
 // remains read-only and cannot authorize dispatch.
export async function reservedRotationPlan(request,registry,runId,now=Date.now()){
 const r=await request("/rotation-reservation",{method:"POST"});
 assert.equal(r.status,200,"Reservation unavailable");
 const state=await r.json();
 const plan=retryPlan(registry,state);
 if(!plan.slots.length){
  assert.equal(state.reservation,null);
  return {...plan,dispatchAuthorized:false,checkpointRevision:state.revision};
 }
 const slots=authorizedBatch(state,runId,now);
 assert.deepEqual(slots,plan.slots,"Reservation differs from coordinator plan");
 const read=await request("/rotation-checkpoint");
 assert.equal(read.status,200);
 const saved=await read.json();
 assert.deepEqual(saved.reservation,state.reservation,"Reservation not persisted");
 assert.equal(saved.revision,state.revision);
 return {...plan,slots,dispatchAuthorized:true,checkpointRevision:state.revision,reservation:state.reservation};
}
