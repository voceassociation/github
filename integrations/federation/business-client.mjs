import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createHash} from "node:crypto";
import {readFile,writeFile,mkdir,rename} from "node:fs/promises";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {allowedClaims,githubIdentity,audience} from "./github-oidc.mjs";
export const stages=[10,20,40,80,160,320,640,800];
const hash=x=>createHash("sha256").update(x).digest("hex");
const read=async path=>JSON.parse(await readFile(path,"utf8"));
const write=async(path,value)=>{await mkdir(join(path,".."),{recursive:true});await writeFile(path+".tmp",JSON.stringify(value,null,2)+"\n");await rename(path+".tmp",path);};
const runPython=(env,plan=false)=>new Promise((resolve,reject)=>{
 const childEnv={...process.env,...env};
 for(const key of ["ACTIONS_ID_TOKEN_REQUEST_TOKEN","ACTIONS_ID_TOKEN_REQUEST_URL","GH_TOKEN","GITHUB_TOKEN"])delete childEnv[key];
 const child=spawn("python",["integrations/federation/business-pilot.py",...(plan?["--plan"]:[])],{env:childEnv,stdio:"inherit"});
 const timeout=setTimeout(()=>child.kill("SIGTERM"),180000);
 child.once("error",err=>{clearTimeout(timeout);reject(err)});
 child.once("exit",(code,signal)=>{clearTimeout(timeout);code===0?resolve():reject(Error("CPU batch failed: "+(signal||code)));});
});
export function batches(plan){
 assert(Array.isArray(plan)&&plan.length<=800);
 assert.equal(new Set(plan.map(x=>x.slotId)).size,plan.length);
 assert.equal(new Set(plan.map(x=>x.missionId)).size,plan.length);
 for(const x of plan){assert(/^[a-z0-9-]+--[a-z0-9-]+$/.test(x.slotId));assert(/^[a-f0-9]{64}$/.test(x.missionId));}
 return Array.from({length:Math.ceil(plan.length/10)},(_,i)=>plan.slice(i*10,i*10+10));
}
export async function runBatch(plan,{request,runId,execute,save,onComplete=async()=>{}}){
 assert(plan.length>0&&plan.length<=10);batches(plan);
 const grants=[], receipts=[], missions=[], leaseProofs=[], deliverables={};
 const leasePath=x=>"/"+x.slotId+"/lease";
 const getLease=x=>request(leasePath(x)+"?missionId="+x.missionId);
 const call=(x,action,epoch,extra={})=>request(leasePath(x),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({missionId:x.missionId,runId,action,epoch,...extra})});
 const ok=async(r,msg)=>{assert.equal(r.status,200,msg);return r.json()};
 try{
   for(const x of plan){
     const previous=await ok(await getLease(x),"Lease read failed");
     // A historic completion must be recovered from a verified artifact, not silently counted.
     assert(previous?.phase!=="completed","Already-completed mission requires prior artifact recovery");
     const lease=await ok(await call(x,"claim",0),"Lease denied");
     assert.equal(lease.phase,"leased");assert.equal(lease.runId,runId);assert.equal(lease.missionId,x.missionId);
     grants.push({...x,epoch:lease.epoch});
   }
   const output=await execute(grants);
   assert.equal(output.failures.length,0,"CPU batch returned failures");
   assert.equal(output.receipts.length,grants.length);
   assert.equal(Object.keys(output.deliverables).length,grants.length);
   for(const grant of grants){
     const {slotId,missionId,epoch}=grant;
     const row=output.receipts.find(r=>r.slotId===slotId&&r.missionId===missionId);
     assert(row&&row.epoch===epoch&&row.processor==="local-cpu"&&row.remoteSubmission===false&&row.inferencePerformed===false&&row.optimum===2&&Number.isInteger(row.models)&&row.models>0,"Invalid CPU receipt");
     const bytes=await output.resultBytes(missionId);
     assert.equal(hash(bytes),row.resultDigest);
     const product=JSON.parse(bytes.toString("utf8"));
     assert.deepEqual(product,output.deliverables[missionId]);
     const [cohort,profile]=slotId.split("--");assert.equal(product.cohort,cohort);assert.equal(product.profile,profile);
     await ok(await call(grant,"heartbeat",epoch),"Lease expired");
     const receiptBody=JSON.stringify({...row,runId});
     const opts={method:"POST",headers:{"Content-Type":"application/json"},body:receiptBody};
     const path="/"+slotId;
     const saved=await ok(await request(path,opts),"Receipt rejected");
     assert.equal(saved.runId,runId);assert.equal(saved.last,hash(receiptBody));
     assert.deepEqual(await ok(await request(path,opts),"Receipt replay failed"),saved);
     assert.deepEqual(await ok(await request(path),"Receipt readback failed"),saved);
     await ok(await call(grant,"checkpoint",epoch,{digest:row.resultDigest}),"Checkpoint rejected");
     // Persist local result before final completion; no success is published before readback.
     await save(missionId,bytes);
     await ok(await call(grant,"complete",epoch,{digest:row.resultDigest}),"Completion rejected");
     const state=await ok(await getLease(grant),"Completion readback failed");
     assert.equal(state.phase,"completed");assert.equal(state.runId,runId);assert.equal(state.checkpoint,row.resultDigest);
     receipts.push(row);deliverables[missionId]=product;
     missions.push({slotId,missionId,resultDigest:row.resultDigest,receiptDigest:saved.last,runId,readBack:true,replayIdempotent:true,disposition:"executed"});
     leaseProofs.push({slotId,missionId,checkpoint:state.checkpoint,completedReadBack:true,epoch,runId});
     await onComplete({receipt:row,mission:missions.at(-1),leaseProof:leaseProofs.at(-1),product});
   }
   return {receipts,missions,leaseProofs,deliverables};
 }finally{
   // Never release completed missions; attempt cleanup for uncompleted acquired grants.
   for(const x of grants.filter(g=>!missions.some(m=>m.missionId===g.missionId))){
     try{await call(x,"release",x.epoch);}catch{}
   }
 }
}
async function liveRequest(){
 let token,exp=0;
 return async(path,opts={})=>{
   if(!token||Date.now()/1000>=exp-30){
     const u=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);u.searchParams.set("audience",audience);
     const r=await fetch(u,{headers:{Authorization:"Bearer "+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:"error",signal:AbortSignal.timeout(15000)});
     assert(r.ok,"OIDC token unavailable");
     token=(await r.json()).value;
     const claims=JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString());
     assert(allowedClaims(claims,Math.floor(Date.now()/1000))&&claims.run_id===process.env.GITHUB_RUN_ID);
     assert(await githubIdentity("Bearer "+token),"OIDC signature verification failed");
     exp=claims.exp;
   }
   return fetch(audience+path,{...opts,headers:{...opts.headers,Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(12000)});
 };
}
async function main(){
 assert.equal(process.env.VOCE_FEDERATION_COST_GATE,"verified");
 assert.equal(process.env.GITHUB_REF,"refs/heads/main");assert.equal(process.env.GITHUB_REPOSITORY,"voceassociation/github");
 const runId=process.env.GITHUB_RUN_ID;assert(/^\d{1,20}$/.test(runId));
 const target=Number(process.env.VOCE_TARGET||10);assert(stages.includes(target));
 const request=await liveRequest();
 const health=await request("/health");assert.equal(health.status,200);
 const h=await health.json();assert.equal(h.auth,"github-oidc");assert.equal(h.configured,800);assert.equal(h.mode,"receipt-storage-and-mission-leases");
 assert.equal((await fetch(audience+"/health",{redirect:"error",signal:AbortSignal.timeout(10000)})).status,401);
 let previous=0;
 for(const stage of stages.filter(x=>x<=target)){
   const directory=join("federation-stages",String(stage));
   await mkdir(directory,{recursive:true});
   const env={VOCE_STAGE:String(stage),VOCE_PREVIOUS_STAGE:String(previous),VOCE_FEDERATION_DIR:directory};
   await runPython(env,true);
   const plan=await read(join(directory,"voce-federation-plan.json"));
   assert.equal(plan.length,stage-previous);
   const proof={stage,previousStage:previous,runId,auth:"github-oidc",configured:800,deployment:audience,missions:[],leaseProofs:[],failures:[],completed:false,expectedMissions:plan.length,verifiedPersistentReceipts:0};
   const receipts=[],deliverables={};
   const persist=async()=>{
     await write(join(directory,"voce-federation-receipts.json"),receipts);
     await write(join(directory,"voce-federation-deliverables.json"),deliverables);
     await write(join(directory,"voce-federation-production-proof.json"),proof);
   };
   let batchNo=0;
   try{
     // Continuation is opt-in and verifies archived result bytes against the live completed lease.
     const resume=process.env.VOCE_RESUME_DIR;
     if(resume){
       const oldDir=join(resume,String(stage));
       let prior;
       try{prior=await read(join(oldDir,"voce-federation-production-proof.json"));}catch(e){if(e.code!=="ENOENT")throw e;}
       if(prior){
         assert.equal(prior.stage,stage);assert.equal(prior.previousStage,previous);
         const oldRows=await read(join(oldDir,"voce-federation-receipts.json"));
         const products=await read(join(oldDir,"voce-federation-deliverables.json"));
         batches(prior.missions);
         for(const m of prior.missions){
           const assignment=plan.find(x=>x.missionId===m.missionId&&x.slotId===m.slotId);
           assert(assignment&&m.readBack===true&&m.replayIdempotent===true);
           const oldReceipt=oldRows.find(x=>x.missionId===m.missionId&&x.slotId===m.slotId);
           assert(oldReceipt&&oldReceipt.resultDigest===m.resultDigest);
           assert.equal(hash(JSON.stringify({...oldReceipt,runId:m.runId})),m.receiptDigest);
           assert(/^\d{1,20}$/.test(m.runId));
           const bytes=await readFile(join(oldDir,"verified-results",m.missionId+".json"));
           assert.equal(hash(bytes),m.resultDigest);assert.deepEqual(JSON.parse(bytes),products[m.missionId]);
           const response=await request("/"+m.slotId+"/lease?missionId="+m.missionId);assert.equal(response.status,200);
           const lease=await response.json();assert.equal(lease.phase,"completed");assert.equal(lease.runId,m.runId);assert.equal(lease.checkpoint,m.resultDigest);
           await mkdir(join(directory,"verified-results"),{recursive:true});await writeFile(join(directory,"verified-results",m.missionId+".json"),bytes);
           receipts.push(oldReceipt);proof.missions.push({...m,disposition:"recovered-verified"});proof.leaseProofs.push({slotId:m.slotId,missionId:m.missionId,checkpoint:lease.checkpoint,completedReadBack:true,epoch:lease.epoch,runId:lease.runId});deliverables[m.missionId]=products[m.missionId];
         }
         proof.verifiedPersistentReceipts=proof.missions.length;await persist();
       }
     }
     for(const batch of batches(plan.filter(x=>!proof.missions.some(m=>m.missionId===x.missionId)))){
       const batchDir=join(directory,"batches",String(++batchNo));
       await mkdir(batchDir,{recursive:true});
       await write(join(batchDir,"voce-federation-plan.json"),plan);
       await runBatch(batch,{request,runId,
         execute:async grants=>{
           await write(join(batchDir,"voce-federation-authorized.json"),grants);
           await runPython({...env,VOCE_FEDERATION_DIR:batchDir});
           return {receipts:await read(join(batchDir,"voce-federation-receipts.json")),deliverables:await read(join(batchDir,"voce-federation-deliverables.json")),failures:await read(join(batchDir,"voce-federation-failures.json")),resultBytes:id=>readFile(join(batchDir,"voce-federation-results",id+".json"))};
         },
         save:async(id,bytes)=>{const folder=join(directory,"verified-results");await mkdir(folder,{recursive:true});await writeFile(join(folder,id+".json"),bytes);},
         onComplete:async({receipt,mission,leaseProof,product})=>{receipts.push(receipt);proof.missions.push(mission);proof.leaseProofs.push(leaseProof);deliverables[mission.missionId]=product;proof.verifiedPersistentReceipts=proof.missions.length;await persist();}
       });

     }
     assert.equal(proof.verifiedPersistentReceipts,plan.length);
     proof.completed=true;
   }catch(e){proof.failures.push({batch:batchNo,error:String(e.message).slice(0,200)});throw e;}
   finally{await persist();}
   console.log(JSON.stringify({stage,previous,verified:proof.verifiedPersistentReceipts,batches:batchNo}));previous=stage;
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
