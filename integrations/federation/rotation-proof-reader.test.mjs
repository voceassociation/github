import test from "node:test";
import assert from "node:assert/strict";
import {readRotationProofs} from "./rotation-proof-reader.mjs";
const ids=["china--evidence-collector","china--documentation-engineer","china--content-quality-editor"];
test("only completed lease qualifies",async()=>{
 const request=async path=>({status:200,json:async()=>path.includes("/lease?")?{phase:path.includes(ids[0])?"completed":"pending",checkpoint:"a".repeat(64)}:path.includes(ids[2])?{}:{runId:"123"}});
 const r=await readRotationProofs(request,ids);
 assert.deepEqual(r.completed.map(x=>x.slotId),[ids[0]]);
 assert.deepEqual(r.unresolved,ids.slice(1));
});
test("fail closed on HTTP error, duplicate or oversized scan",async()=>{
 const request=async()=>({status:401});
 await assert.rejects(readRotationProofs(request,ids));
 await assert.rejects(readRotationProofs(request,[ids[0],ids[0]]));
 await assert.rejects(readRotationProofs(request,Array.from({length:13},(_,i)=>"china--p"+i)));
});
