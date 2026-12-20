import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rotationPreflight} from "./rotation-preflight.mjs";
import {nextBatch} from "./rotation-selector.mjs";
const registry=JSON.parse(readFileSync(new URL("../../data/voce-global-agent-network.json",import.meta.url)));
test("completed slot removed; replacement not dispatched without scan",async()=>{
 const ids=nextBatch(registry,[]).slots;
 const request=async path=>({status:200,json:async()=>path.includes("/lease?")?{phase:"completed",checkpoint:"a".repeat(64)}:path==="/"+ids[0]?{runId:"123"}:{}});
 const r=await rotationPreflight(request,registry);
 assert.deepEqual(r.slots,ids.slice(1));
 assert.equal(r.observedCompleted.length,1);
 assert.equal(r.needsFurtherScan,true);
 assert.equal(r.dispatchAuthorized,false);
});
test("three unresolved slots remain read-only",async()=>{
 const r=await rotationPreflight(async()=>({status:200,json:async()=>({})}),registry);
 assert.equal(r.slots.length,3);
 assert.equal(r.dispatchAuthorized,false);
 assert.equal(r.needsFurtherScan,false);
});
