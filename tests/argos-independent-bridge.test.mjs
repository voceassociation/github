import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {generateKeyPairSync,sign,createHash,randomBytes} from "node:crypto";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {executeIndependentCandidate} from "../scripts/argos-independent-bridge.mjs";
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
