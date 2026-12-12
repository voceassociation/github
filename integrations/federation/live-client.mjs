import assert from "node:assert/strict";
import {readFile,writeFile} from "node:fs/promises";
const base="https://voce-agent-federation.voceassociation.workers.dev";
const u=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);u.searchParams.set("audience",base);
const result=await fetch(u,{headers:{Authorization:"Bearer "+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:"error",signal:AbortSignal.timeout(15000)});
assert(result.ok,"GitHub identity unavailable");
const {value:token}=await result.json();assert(token,"Missing identity");
const headers={Authorization:"Bearer "+token};
const request=(path,opts={})=>fetch(base+path,{...opts,headers:{...headers,...opts.headers},redirect:"error",signal:AbortSignal.timeout(12000)});
let health;
for(let i=0;i<24;i++){
 try{let r=await request("/health");if(r.ok){health=await r.json();if(health.auth==="github-oidc"&&health.configured===800)break;}}catch{}
 if(i<23)await new Promise(r=>setTimeout(r,10000));
}
assert.equal(health?.auth,"github-oidc","Live route or authentication not verified");
assert.equal(health.configured,800);
assert.equal((await fetch(base+"/health",{redirect:"error",signal:AbortSignal.timeout(10000)})).status,401);
assert.equal((await request("/not-a-voce-slot")).status,404);
const rows=JSON.parse(await readFile("voce-federation-receipts.json","utf8"));
const proofs=[];
for(const raw of rows){
 const path="/"+raw.slotId;
 const body=JSON.stringify({...raw,runId:process.env.GITHUB_RUN_ID});
 const opts={method:"POST",headers:{"Content-Type":"application/json"},body};
 const a=await request(path,opts);assert.equal(a.status,200,"Live receipt failed");const saved=await a.json();
 assert.equal(saved.runId,process.env.GITHUB_RUN_ID);
 assert.match(saved.last,/^[a-f0-9]{64}$/);assert(saved.count>0);
 const b=await request(path,opts);assert.equal(b.status,200);assert.deepEqual(await b.json(),saved);
 const g=await request(path);assert.equal(g.status,200);assert.deepEqual(await g.json(),saved);
 proofs.push({slotId:raw.slotId,status:"production-receipt-persisted",readBack:true,replayIdempotent:true,count:saved.count,digest:saved.last,runId:saved.runId});
}
const report={deployment:base,auth:"github-oidc",configured:800,missions:proofs,verifiedPersistentReceipts:proofs.length,unauthorizedRejected:true,unknownSlotRejected:true,externalAgents:0,paidModelCalls:0,physicalQpu:0};
await writeFile("voce-federation-production-proof.json",JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report));assert.equal(proofs.length,3);
