import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nextBatch} from "./rotation-selector.mjs";
const registry=JSON.parse(readFileSync(new URL("../../data/voce-global-agent-network.json",import.meta.url)));
const proof=slotId=>({slotId,authenticated:true,completedReadBack:true,checkpoint:"a".repeat(64)});
test("800 unique slots, 267 batches, final two, restart and duplicate evidence",()=>{
 const completed=[];const seen=new Set();let batches=0;
 while(true){const b=nextBatch(registry,JSON.parse(JSON.stringify(completed)));if(!b.slots.length)break;
 for(const id of b.slots){assert(!seen.has(id));seen.add(id);completed.push(proof(id),proof(id));}
 batches++;if(b.remaining===2)assert.equal(b.slots.length,2);
 }
 assert.equal(seen.size,800);assert.equal(batches,267);
});
test("unverified receipt does not advance; unknown slot fails closed",()=>{
 const id=nextBatch(registry,[]).slots[0];
 assert.equal(nextBatch(registry,[{slotId:id,authenticated:true}]).slots[0],id);
 assert.throws(()=>nextBatch(registry,[proof("unknown")]));
});
