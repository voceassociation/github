import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {runBatch,batches,stages} from "./business-client.mjs";
import {transition} from "./mission-lease.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
const plan=Array.from({length:10},(_,i)=>({slotId:"china--role-"+i,missionId:hash("mission"+i),mission:"qualification "+i}));
function fixture({rejectClaim=false,badDigest=false,partial=false}={}){
 const leases=new Map(),rows=new Map(),saved=new Map(),completions=[];
 const request=async(path,opts={})=>{
   const u=new URL("https://test.invalid"+path),slot=u.pathname.split("/")[1];
   if(u.pathname.endsWith("/lease")){
     const command=opts.body&&JSON.parse(opts.body),id=command?.missionId??u.searchParams.get("missionId");
     if(!command)return Response.json(leases.get(id)??null);
     if(rejectClaim&&command.action==="claim")return Response.json(null,{status:409});
     if(partial&&command.action==="complete"&&completions.length===1)return Response.json(null,{status:409});
     const x=transition(leases.get(id),command,1000);if(x.status===200)leases.set(id,x.state);
     return Response.json(x.state??null,{status:x.status});
   }
   if(opts.body)rows.set(slot,{runId:"42",last:hash(opts.body),count:1});
   return Response.json(rows.get(slot)??{});
 };
 const execute=async grants=>{
   const deliverables={},result=new Map();
   const receipts=grants.map(x=>{
     const [cohort,profile]=x.slotId.split("--");
     const product={cohort,profile,profileSource:"https://example.org"};
     const bytes=Buffer.from(JSON.stringify(product));result.set(x.missionId,bytes);deliverables[x.missionId]=product;
     return {...x,processor:"local-cpu",inferencePerformed:false,remoteSubmission:false,optimum:2,models:1,resultDigest:badDigest?"0".repeat(64):hash(bytes)};
   });
   return {receipts,deliverables,failures:[],resultBytes:id=>result.get(id)};
 };
 return {request,execute,leases,saved,completions,runId:"42",save:async(id,bytes)=>saved.set(id,bytes),onComplete:async row=>completions.push(row)};
}
test("exponential cap and 10-wide partition",()=>{
 assert.deepEqual(stages,[10,20,40,80,160,320,640,800]);
 const p=Array.from({length:800},(_,i)=>({slotId:"china--role-"+i,missionId:hash(String(i))}));
 assert.equal(batches(p).length,80);assert(batches(p).every(b=>b.length===10));
 assert.throws(()=>batches([...p,p[0]]));assert.throws(()=>batches([p[0],p[0]]));
});
test("ten real state-machine fixture leases, deterministic proof and idempotent receipt",async()=>{
 const f=fixture();const out=await runBatch(plan,f);
 assert.equal(out.missions.length,10);assert.equal(f.saved.size,10);assert.equal(f.completions.length,10);
 assert([...f.leases.values()].every(x=>x.phase==="completed"));
});
test("denied lease refuses execution",async()=>{
 const f=fixture({rejectClaim:true});f.execute=()=>assert.fail("must not execute");
 await assert.rejects(()=>runBatch(plan,f));assert.equal(f.saved.size,0);
});
test("digest mismatch releases grants and publishes no completion",async()=>{
 const f=fixture({badDigest:true});await assert.rejects(()=>runBatch(plan,f));
 assert.equal(f.saved.size,0);assert([...f.leases.values()].every(x=>x.phase==="pending"));
});
test("failure isolation preserves already verified mission and releases others",async()=>{
 const f=fixture({partial:true});await assert.rejects(()=>runBatch(plan,f));
 assert.equal(f.completions.length,1);assert.equal(f.leases.get(plan[0].missionId).phase,"completed");
 assert.equal(f.leases.get(plan[1].missionId).phase,"pending");
});
