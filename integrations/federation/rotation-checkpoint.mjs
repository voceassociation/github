import assert from "node:assert/strict";
import {nextBatch} from "./rotation-selector.mjs";
// Pure state transition; durable store must enforce compare-and-swap revision.
export function advanceCheckpoint(registry, previous, observed, expectedRevision){
 assert.equal(previous.revision,expectedRevision,"Stale checkpoint");
 assert(Number.isSafeInteger(previous.revision)&&previous.revision>=0);
 const before=nextBatch(registry,previous.proofs);
 const allowed=new Set(before.slots);
 for(const p of observed){
  assert(allowed.has(p.slotId),"Unexpected slot");
  assert(p.authenticated===true&&p.completedReadBack===true);
  assert.match(p.checkpoint,/^[a-f0-9]{64}$/);
 }
 const proofs=[...new Map([...previous.proofs,...observed].map(p=>[p.slotId,p])).values()];
 const after=nextBatch(registry,proofs);
 assert(after.validated>=before.validated);
 return {revision:previous.revision+(after.validated>before.validated?1:0),proofs,validated:after.validated,remaining:after.remaining,scope:"bounded-control-smoke-only"};
}
