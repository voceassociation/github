import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nextBatch} from "./rotation-selector.mjs";
import {advanceCheckpoint} from "./rotation-checkpoint.mjs";
const registry=JSON.parse(readFileSync(new URL("../../data/voce-global-agent-network.json",import.meta.url)));
const proof=slotId=>({slotId,authenticated:true,completedReadBack:true,checkpoint:"a".repeat(64)});
test("checkpoint advances across 267 batches and survives serialization",()=>{
 let state={revision:0,proofs:[]};
 for(let i=0;i<267;i++){
  const ids=nextBatch(registry,state.proofs).slots;
  state=JSON.parse(JSON.stringify(advanceCheckpoint(registry,state,ids.map(proof),state.revision)));
 }
 assert.equal(state.validated,800);assert.equal(state.remaining,0);assert.equal(state.revision,267);
});
test("stale revision, out-of-batch and unverified proof rejected",()=>{
 const state={revision:0,proofs:[]};
 const id=nextBatch(registry,[]).slots[0];
 assert.throws(()=>advanceCheckpoint(registry,state,[proof(id)],1));
 assert.throws(()=>advanceCheckpoint(registry,state,[proof("unknown")],0));
 assert.throws(()=>advanceCheckpoint(registry,state,[{slotId:id}],0));
 assert.equal(advanceCheckpoint(registry,state,[],0).revision,0);
});
