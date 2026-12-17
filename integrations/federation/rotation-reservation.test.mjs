import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reserveBatch,authorizedBatch} from "./rotation-reservation.mjs";
const registry=JSON.parse(readFileSync(new URL("../../data/voce-global-agent-network.json",import.meta.url)));
test("reservation survives restart, rejects concurrent run and stale revision",()=>{
 const s=reserveBatch(registry,{revision:0,proofs:[]}, "123",1000);
 const restored=JSON.parse(JSON.stringify(s));
 assert.equal(authorizedBatch(restored,"123",1001).length,3);
 assert.deepEqual(reserveBatch(registry,restored,"123",1002),restored);
 assert.throws(()=>reserveBatch(registry,restored,"124",1002),/Concurrent/);
 assert.throws(()=>authorizedBatch({...restored,revision:1},"123",1002));
 assert.throws(()=>authorizedBatch(restored,"123",601000));
 const next=reserveBatch(registry,restored,"124",601000);
 assert.equal(next.reservation.runId,"124");
});
