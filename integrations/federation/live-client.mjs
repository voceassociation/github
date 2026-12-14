import assert from "node:assert/strict";
import {runtimeStage} from "../autonomous-os/policy.mjs";
import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
import {allowedClaims,githubIdentity} from "./github-oidc.mjs";
const base="https://voce-agent-federation.voceassociation.workers.dev";
const u=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);u.searchParams.set("audience",base);
const result=await fetch(u,{headers:{Authorization:"Bearer "+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:"error",signal:AbortSignal.timeout(15000)});
assert(result.ok,"GitHub identity unavailable");
const {value:token}=await result.json();assert(token,"Missing identity");
const claims=JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString("utf8"));
const now=Math.floor(Date.now()/1000);
console.log(JSON.stringify({oidcDiagnostics:{allowed:allowedClaims(claims,now),issuer:claims.iss==="https://token.actions.githubusercontent.com",audience:claims.aud===base,repository:claims.repository,repositoryId:claims.repository_id,ownerId:claims.repository_owner_id,ref:claims.ref,workflow:claims.workflow_ref,event:claims.event_name,runIdType:typeof claims.run_id,runIdMatches:String(claims.run_id)===process.env.GITHUB_RUN_ID,ttl:claims.exp-now,issuedAge:now-claims.iat,lifetime:claims.exp-claims.iat,iatType:typeof claims.iat,expType:typeof claims.exp}}));
assert(allowedClaims(claims,now),"GitHub OIDC claims do not match approved workflow policy");
const verified=await githubIdentity("Bearer "+token);console.log(JSON.stringify({localSignatureVerified:!!verified}));assert(verified,"GitHub signature verification failed locally");
const headers={Authorization:"Bearer "+token};
const request=(path,opts={})=>fetch(base+path,{...opts,headers:{...headers,...opts.headers},redirect:"error",signal:AbortSignal.timeout(12000)});
let health;
for(let i=0;i<8;i++){
 try{let r=await request("/health");console.log(JSON.stringify({healthAttempt:i+1,status:r.status,cfRay:r.headers.get("cf-ray")}));if(r.ok){health=await r.json();if(health.auth==="github-oidc"&&health.configured===800)break;}}catch(e){console.log(JSON.stringify({healthAttempt:i+1,error:e.name,cause:e.cause?.code??null}));}
 if(i<7)await new Promise(r=>setTimeout(r,5000));
}
assert.equal(health?.auth,"github-oidc","Live route or authentication not verified");
assert.equal(health.configured,800);
assert.equal((await fetch(base+"/health",{redirect:"error",signal:AbortSignal.timeout(10000)})).status,401);
assert.equal((await request("/not-a-voce-slot")).status,404);
// Optional read-only shadow preflight; never dispatch from this report.
if(process.env.VOCE_ROTATION_SHADOW==="1" || process.env.VOCE_ROTATION_PLAN_ONLY==="1"){
 const {rotationPreflight,reservedRotationPlan}=await import("./rotation-preflight.mjs");
 const registry=JSON.parse(await readFile("data/voce-global-agent-network.json","utf8"));

 const checkpointResponse=await request("/rotation-checkpoint");
 assert.equal(checkpointResponse.status,200,"Rotation coordinator unavailable");
 const checkpoint=await checkpointResponse.json();
 assert(Number.isSafeInteger(checkpoint.revision)&&Array.isArray(checkpoint.proofs));
 const plan=process.env.VOCE_ROTATION_PLAN_ONLY==="1" ? await reservedRotationPlan(request,registry,process.env.GITHUB_RUN_ID) : await rotationPreflight(request,registry,checkpoint.proofs);
 if(process.env.VOCE_ROTATION_PLAN_ONLY!=="1")plan.checkpointRevision=checkpoint.revision;
 await writeFile("voce-rotation-shadow.json",JSON.stringify(plan,null,2)+"\n");
 console.log(JSON.stringify({rotationShadow:plan}));
 if(process.env.VOCE_ROTATION_PLAN_ONLY==="1")process.exit(0);
}
const rows=JSON.parse(await readFile("voce-federation-receipts.json","utf8"));
if(process.env.VOCE_ROTATION_COMMIT==="1"){
 const plan=JSON.parse(await readFile("voce-rotation-shadow.json","utf8"));
 assert.equal(plan.dispatchAuthorized,true,"Rotation dispatch not authorized");
 const {authorizedBatch}=await import("./rotation-reservation.mjs");
 const response=await request("/rotation-checkpoint");assert.equal(response.status,200);
 const current=await response.json();
 assert.deepEqual(current.reservation,plan.reservation,"Reservation changed");
 assert.deepEqual(authorizedBatch(current,process.env.GITHUB_RUN_ID,Date.now()),plan.slots);
 assert.deepEqual(rows.map(r=>r.slotId).sort(),[...plan.slots].sort(),"Receipt slots differ from rotation plan");
}
const proofs=[];
const crossRun=[];
for(const raw of rows){
 const path="/"+raw.slotId;
 const before=await request(path);assert.equal(before.status,200);const prior=await before.json();
 const body=JSON.stringify({...raw,runId:process.env.GITHUB_RUN_ID});
 const opts={method:"POST",headers:{"Content-Type":"application/json"},body};
 const a=await request(path,opts);assert.equal(a.status,200,"Live receipt failed");const saved=await a.json();
 assert.equal(saved.runId,process.env.GITHUB_RUN_ID);
 assert.match(saved.last,/^[a-f0-9]{64}$/);assert(saved.count>0);
 const b=await request(path,opts);assert.equal(b.status,200);assert.deepEqual(await b.json(),saved);
 const g=await request(path);assert.equal(g.status,200);assert.deepEqual(await g.json(),saved);
 if(prior.runId && prior.runId!==process.env.GITHUB_RUN_ID){
  assert(BigInt(prior.runId)<BigInt(process.env.GITHUB_RUN_ID),"Prior run must precede current run");
  assert.match(prior.last,/^[a-f0-9]{64}$/);assert.equal(saved.count,prior.count+1,"Durable counter must advance exactly once across runs");
  crossRun.push({slotId:raw.slotId,priorRunId:prior.runId,currentRunId:saved.runId,priorCount:prior.count,currentCount:saved.count,priorDigest:prior.last,currentDigest:saved.last});
 }
 proofs.push({slotId:raw.slotId,status:"production-receipt-persisted",readBack:true,replayIdempotent:true,count:saved.count,digest:saved.last,runId:saved.runId});
}
const leaseProofs=[];
assert.equal(health.mode,"receipt-storage-and-mission-leases","Expected production lease version");
const hashText=s=>createHash("sha256").update(s).digest("hex");
for(const raw of rows){
 const path="/"+raw.slotId+"/lease";
 const missionId=hashText("voce-smoke:"+process.env.GITHUB_RUN_ID+":"+raw.slotId);
 const digest=hashText(JSON.stringify(raw)),runId=process.env.GITHUB_RUN_ID;
 const call=async(action,epoch,extra={})=>request(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({missionId,runId,action,epoch,...extra})});
 const claim=await call("claim",0);assert.equal(claim.status,200);const a=await claim.json();
 assert.equal((await call("claim",0)).status,409);
 assert.equal((await call("checkpoint",a.epoch,{digest})).status,200);
 assert.equal((await call("heartbeat",a.epoch)).status,200);
 assert.equal((await call("release",a.epoch)).status,200);
 const next=await call("claim",0);assert.equal(next.status,200);const b=await next.json();
 assert.equal(b.checkpoint,digest);assert.equal(b.epoch,a.epoch+1);
 assert.equal((await call("complete",a.epoch,{digest})).status,409);
 assert.equal((await call("complete",b.epoch,{digest})).status,200);
 const read=await request(path+"?missionId="+missionId);assert.equal(read.status,200);
 const state=await read.json();assert.equal(state.phase,"completed");assert.equal(state.checkpoint,digest);
 assert.equal((await call("claim",0)).status,409);
 leaseProofs.push({slotId:raw.slotId,missionId,runId,checkpoint:digest,releaseRecovery:true,staleEpochRejected:true,duplicateRejected:true,completedReadBack:true,kind:"bounded-control-smoke-not-autonomous-inference"});
}
const runtimeControl=runtimeStage(proofs.map(p=>({profileId:p.slotId,authenticated:!!verified,completed:leaseProofs.some(l=>l.slotId===p.slotId&&l.completedReadBack),readBack:p.readBack,recoveryVerified:leaseProofs.some(l=>l.slotId===p.slotId&&l.releaseRecovery)})));
assert.equal(runtimeControl.distinct,proofs.length);
const report={runtimeControl,runtimeControlScope:"bounded-control-smoke-not-autonomous-inference",leaseProofs,deployment:base,auth:"github-oidc",configured:800,missions:proofs,verifiedPersistentReceipts:proofs.length,crossRunDurableState:crossRun,autonomousWorkerPersistence:"not-tested",unauthorizedRejected:true,unknownSlotRejected:true,externalAgents:0,paidModelCalls:0,physicalQpu:0};
await writeFile("voce-federation-production-proof.json",JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report));assert(proofs.length>=1&&proofs.length<=3);
if(process.env.VOCE_ROTATION_COMMIT==="1"){
 const update=await request("/rotation-checkpoint",{method:"POST"});
 assert.equal(update.status,200,"Rotation checkpoint update failed");
 const saved=await update.json();
 assert(rows.every(r=>saved.proofs.some(p=>p.slotId===r.slotId&&p.runId===process.env.GITHUB_RUN_ID)),"Checkpoint missing current run proof");
 const read=await request("/rotation-checkpoint");assert.equal(read.status,200);
 assert.deepEqual(await read.json(),saved);
 await writeFile("voce-rotation-checkpoint.json",JSON.stringify(saved,null,2)+"\n");
}

const media=JSON.parse(await readFile("voce-media-missions.json","utf8"));
assert.equal(media.scope,"planned-only");
assert.equal(media.missions.length,3);
const mediaReservations=[];
for(const m of media.missions){
 const path="/"+m.slotId+"/lease", query=path+"?missionId="+m.missionId;
 const before=await request(query);assert.equal(before.status,200);
 const prior=await before.json();
 assert(prior?.phase!=="completed","Unexpected completed media mission");
 const call=(action,epoch,extra={})=>request(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({missionId:m.missionId,runId:process.env.GITHUB_RUN_ID,action,epoch,...extra})});
 const claim=await call("claim",0);assert.equal(claim.status,200);const lease=await claim.json();
 assert.equal((await call("checkpoint",lease.epoch,{digest:m.digest})).status,200);
 assert.equal((await call("release",lease.epoch)).status,200);
 const read=await request(query);assert.equal(read.status,200);const state=await read.json();
 assert.equal(state.phase,"pending");assert.equal(state.checkpoint,m.digest);
 mediaReservations.push({slotId:m.slotId,missionId:m.missionId,checkpoint:m.digest,phase:state.phase,readBack:true,publicationVerified:false,inferencePerformed:false});
}
await writeFile("voce-media-reservations.json",JSON.stringify({scope:"durable-reservation-only",mediaReservations},null,2)+"\n");
console.log(JSON.stringify({mediaReservations}));
