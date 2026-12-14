import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {retryPlan,recordAttempt} from "./rotation-retry-policy.mjs";
const registry=JSON.parse(readFileSync(new URL("../../data/voce-global-agent-network.json",import.meta.url)));
const proof=slotId=>({slotId,authenticated:true,completedReadBack:true,checkpoint:"a".repeat(64)});
test("failed first slot does not block untried IDs; quarantine stays unvalidated",()=>{
 let s={revision:0,proofs:[],failures:{}};
 const first=retryPlan(registry,s).slots[0];
 let attempts=0;
 for(let i=0;i<270;i++){
  const ids=retryPlan(registry,s).slots;if(!ids.length)break;
  s=JSON.parse(JSON.stringify(recordAttempt(registry,s,ids.map(slotId=>slotId===first?{slotId,status:"terminal-attempt-failed",attemptId:"attempt-"+(++attempts)}:{slotId,status:"completed",proof:proof(slotId)}),s.revision)));
 }
 const p=retryPlan(registry,s);assert.equal(attempts,3);assert.equal(p.validated,799);assert.equal(p.remaining,1);assert.deepEqual(p.quarantined,[first]);assert.equal(p.slots.length,0);
});
test("stale revision, duplicate outcomes, and missing proof rejected",()=>{
 const s={revision:0,proofs:[],failures:{}},id=retryPlan(registry,s).slots[0],o={slotId:id,status:"completed",proof:proof(id)};
 assert.throws(()=>recordAttempt(registry,s,[o],1));
 assert.throws(()=>recordAttempt(registry,s,[o,o],0));
 assert.throws(()=>recordAttempt(registry,s,[{slotId:id,status:"completed"}],0));
});
