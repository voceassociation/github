import assert from "node:assert/strict";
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
const rows=JSON.parse(await readFile("voce-federation-receipts.json","utf8"));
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
const report={deployment:base,auth:"github-oidc",configured:800,missions:proofs,verifiedPersistentReceipts:proofs.length,crossRunDurableState:crossRun,autonomousWorkerPersistence:"not-tested",unauthorizedRejected:true,unknownSlotRejected:true,externalAgents:0,paidModelCalls:0,physicalQpu:0};
await writeFile("voce-federation-production-proof.json",JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report));assert.equal(proofs.length,3);
