import assert from "node:assert/strict";
import {nextBatch} from "./rotation-selector.mjs";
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
