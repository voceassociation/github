import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {generateKeyPairSync,sign,createHash,randomBytes} from "node:crypto";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {executeIndependentCandidate} from "../scripts/argos-independent-bridge.mjs";
import {rehearseStagedPublisher} from "../scripts/argos-staged-publisher.mjs";
const dir=process.env.ARGOS_INDEPENDENT_SOURCE;
if(!dir)throw Error("missing pinned independent checkout");
const {authorize,PIN}=await import(pathToFileURL(resolve(dir,"verify.mjs")));
const {schema}=await import(pathToFileURL(resolve(dir,"store.mjs")));
const hash=x=>createHash("sha256").update(x).digest("hex");
assert.equal(hash(Buffer.from(PIN,"base64")),"819deea2db70ddf58efa9e15b07b746299f2b1916c7c906dd4be6583800b783c");
const a=generateKeyPairSync("ed25519"),b=generateKeyPairSync("ed25519");
const pub=k=>k.publicKey.export({type:"spki",format:"der"}).toString("base64");
const seal=(k,obj)=>{const payload=JSON.stringify(obj);return {payload,signature:sign(null,Buffer.from(payload),k.privateKey).toString("base64url")}};
const artifact=Buffer.from("isolated interoperability artifact");
const base={pr:171,headSha:"f8312cdded0a5a4fdfc684983cd8d3e126a2e834",baseSha:"54c34d3b4c67319f74d7debe0a6dca85f615fb94",mergeSha:"c".repeat(40),target:"github",artifact:hash(artifact),action:"DEPLOY",environment:"local-test",targetVersionId:null};
function fixture(overrides={},trustOverrides={}){
  const ctx={...base,...overrides}, now=Date.now();
  const ci=[{runId:1,conclusion:"success",artifactSha256:ctx.artifact},{runId:2,conclusion:"success",artifactSha256:"e".repeat(64)}];
  const p={...ctx,environment:"production",schema:"voce-argos-release-v1",repository:"voceassociation/github",verdict:"PASS",anomalies:[],scope:"mcp-excellence-predictive-intelligence",nonce:randomBytes(16).toString("hex"),ci,evidence:["https://github.com/voceassociation/github/pull/171"],issuedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+60000).toISOString()};
  const verdict=seal(a,p);
  const trust=seal(b,{...ctx,environment:"production",schema:"argos-trust-v1",scope:p.scope,ci,fingerprint:hash(Buffer.from(pub(a),"base64")),ledger:"d".repeat(40),releaseDigest:hash(verdict.payload),checked:now,until:now+60000,enabled:true,epoch:1,revokedNonces:[],...trustOverrides});
  return {...ctx,verdict,trust};
}
function runtime(path=":memory:"){
 let db=new DatabaseSync(path);
 const sql={exec(q,...args){const rows=db.prepare(q).all(...args);return {toArray:()=>rows}}};
 const storage={sql,transactionSync(fn){db.exec("BEGIN IMMEDIATE");try{const v=fn();db.exec("COMMIT");return v}catch(e){db.exec("ROLLBACK");throw e}}};
 schema(sql);
 return {consume:input=>authorize(storage,input,pub(a),pub(b)),close:()=>db.close()};
}
async function run(r,ledger,extra={}){
 let effects=0;
 const result=await executeIndependentCandidate({release:r,artifact,consume:ledger.consume,publish:async p=>{assert.deepEqual(p.bytes,artifact);effects++},...extra});
 return {result,effects};
}
test("actual pinned #3 authority consumes two ephemeral signatures and exact bytes once",async()=>{
 const ledger=runtime(),r=fixture();try{assert.deepEqual((await run(r,ledger)).effects,1);assert.equal((await run(r,ledger)).result.ok,false);}finally{ledger.close()}
});
test("12 concurrent attempts through actual #3 SQLite authority cause one effect",async()=>{
 const ledger=runtime(),r=fixture();try{const outcomes=await Promise.all(Array.from({length:12},()=>run(r,ledger)));assert.equal(outcomes.reduce((n,x)=>n+x.effects,0),1)}finally{ledger.close()}
});
test("wrong merge SHA, base SHA, target, artifact, forged signature, missing attestation denied",async()=>{
 const r=fixture();
 for(const candidate of [{...r,mergeSha:"f".repeat(40)},{...r,baseSha:"f".repeat(40)},{...r,target:"other"},{...r,verdict:{...r.verdict,signature:"A".repeat(86)}},{...r,trust:undefined}]){
  const ledger=runtime();try{assert.equal((await run(candidate,ledger)).effects,0)}finally{ledger.close()}
 }
 const ledger=runtime();try{assert.equal((await run(r,ledger,{artifact:Buffer.from("other")})).effects,0)}finally{ledger.close()}
});
test("production, rollback and PR173 are denied by candidate HOLD or pinned authority policy",async()=>{
 for(const r of [fixture({environment:"production"}),fixture({action:"ROLLBACK",targetVersionId:"version"}),fixture({pr:173,headSha:"52b9cb0e6281d8a46755215101c44431d681a3a9",baseSha:"54c34d3b4c67319f74d7debe0a6dca85f615fb94"})]){
 const ledger=runtime();try{assert.equal((await run(r,ledger)).result.ok,false)}finally{ledger.close()}
 }
});
test("revoked, expired trust or advisory queue response never authorizes effect",async()=>{
 for(const r of [fixture({}, {enabled:false}),fixture({}, {until:Date.now()-1})]){
 const ledger=runtime();try{assert.equal((await run(r,ledger)).effects,0)}finally{ledger.close()}
 }
 const ledger=runtime();try{assert.equal((await run(fixture(),ledger,{consume:async()=>({decision:"verified"})})).effects,0)}finally{ledger.close()}
});
test("lost consume response and persistent replay after sqlite close/reopen",async()=>{
 const dir=mkdtempSync(tmpdir()+"/argos-bridge-"),path=dir+"/state",r=fixture();let ledger=runtime(path);
 try{let consumed=false;assert.equal((await run(r,ledger,{consume:async input=>{consumed=await ledger.consume(input);throw Error("lost response")}})).effects,0);assert.equal(consumed,true);
 ledger.close();ledger=runtime(path);assert.equal((await run(r,ledger)).effects,0);
 }finally{ledger.close();rmSync(dir,{recursive:true,force:true})}
});

// Staged publisher integration through the exact independent SQLite verifier.
// No success stub at the consume boundary and no production credentials.
const baseline="11111111-1111-1111-1111-111111111111";
const staged="22222222-2222-2222-2222-222222222222";
const deployment="33333333-3333-3333-3333-333333333333";
function stageFixture(release,ledger){
 let active=baseline;
 const attempts=[];
 const provider={
  activeVersion:async()=>active,
  uploadVersion:async x=>{assert.deepEqual(x.bytes,artifact);assert.equal(x.digest,hash(artifact));attempts.push("upload");return {versionId:staged,digest:x.digest,target:x.target}},
  activateVersion:async x=>{assert.equal(x.versionId,staged);assert.equal(x.expectedActiveVersionId,baseline);attempts.push("activate");active=x.versionId;return {versionId:active,deploymentId:deployment}}
 };
 return {release,artifact,provider,consume:ledger.consume,expectedActiveVersionId:baseline,attempts};
}
test("staged publisher integrates actual independent SQLite consume: 16 concurrent submissions, one upload and activation",async()=>{
 const ledger=runtime(),f=stageFixture(fixture(),ledger);
 try{const out=await Promise.all(Array.from({length:16},()=>rehearseStagedPublisher(f)));assert.equal(out.filter(o=>o.ok).length,1);assert.deepEqual(f.attempts,["upload","activate"]);assert.equal(out.find(o=>o.ok).receipt.versionId,staged);}finally{ledger.close()}
});
test("staged publisher rejects either invalid signature, unknown scope, expired or disabled trust and advisory receipts",async()=>{
 const candidate=fixture();
 for(const release of [
  {...candidate,verdict:{...candidate.verdict,signature:"A".repeat(86)}},
  {...candidate,trust:{...candidate.trust,signature:"A".repeat(86)}},
  fixture({pr:173}),fixture({}, {enabled:false}),fixture({}, {until:Date.now()-1})
 ]){
  const ledger=runtime(),f=stageFixture(release,ledger);try{assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.attempts,[])}finally{ledger.close()}
 }
 const ledger=runtime(),f=stageFixture(fixture(),ledger);
 try{f.consume=async()=>({decision:"verified"});assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.attempts,[])}finally{ledger.close()}
});
test("staged publisher lost consumption response persists across SQLite reopen; no provider side effects",async()=>{
 const folder=mkdtempSync(tmpdir()+"/argos-staged-consume-"),path=folder+"/state",release=fixture();let ledger=runtime(path);
 try{const f=stageFixture(release,ledger),consume=f.consume;
 f.consume=async input=>{assert.equal(await consume(input),true);throw Error("lost response")};
 assert.equal((await rehearseStagedPublisher(f)).reason,"consume_unknown_reconcile");assert.deepEqual(f.attempts,[]);
 ledger.close();ledger=runtime(path);const retry=stageFixture(release,ledger);
 assert.equal((await rehearseStagedPublisher(retry)).ok,false);assert.deepEqual(retry.attempts,[]);
 }finally{ledger.close();rmSync(folder,{recursive:true,force:true})}
});
test("staged publisher does not retry ambiguous activation after genuine independent consumption",async()=>{
 const ledger=runtime(),f=stageFixture(fixture(),ledger);
 try{f.provider.activateVersion=async()=>{f.attempts.push("activate");throw Error("lost response")};
 assert.equal((await rehearseStagedPublisher(f)).reason,"publisher_unknown_reconcile");assert.deepEqual(f.attempts,["upload","activate"]);
 assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.attempts,["upload","activate"]);}finally{ledger.close()}
});
test("staged publisher rejects tampered artifact, incorrect version receipt and changed baseline",async()=>{
 for(const change of ["artifact","receipt","baseline"]){
  const ledger=runtime(),f=stageFixture(fixture(),ledger);try{
   if(change==="artifact")f.artifact=Buffer.from("tampered");
   if(change==="receipt")f.provider.uploadVersion=async()=>({versionId:staged,digest:"0".repeat(64),target:"github"});
   if(change==="baseline")f.provider.activeVersion=async()=>staged;
   assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.attempts,[]);
  }finally{ledger.close()}
 }
});
