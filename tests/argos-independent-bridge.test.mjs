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
const {transportSchema,processConsumeV2,queueClient,queueClientFixture,nativeConsume}=await import(pathToFileURL(resolve(dir,"queue-transport.mjs")));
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
 schema(sql);transportSchema(sql);
 return {storage,consume:input=>authorize(storage,input,pub(a),pub(b)),close:()=>db.close()};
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

// Transport-v2 commissioning. Four distinct ephemeral identities; the pinned
// authority validates the two release signatures and SQLite consumes the nonce.
import {createConsumeTransport,processConsumeTransport,makeQueueExchange} from "../scripts/argos-consume-transport.mjs";
const requester=generateKeyPairSync("ed25519"),responder=generateKeyPairSync("ed25519");
function transportFixture(ledger,mutate=x=>x){
 let last=null,calls=0;
 const cfg={requestKey:pub(requester),receiptKey:pub(responder),signRequest:async p=>seal(requester,p),exchange:async envelope=>{
   calls++;
   let response=null;
   // Actual pinned native receipt signer; all four keys are ephemeral fixtures.
   await nativeConsume({envelope,requestKey:pub(requester),pin:pub(a),attestor:pub(b),
     receiptKey:pub(responder),receiptPrivate:responder.privateKey.export({type:"pkcs8",format:"der"}).toString("base64"),
     consume:envelope=>processConsumeV2({envelope,requestKey:pub(requester),pin:pub(a),attestor:pub(b),storage:ledger.storage,check:ledger.consume}),
     reply:async value=>{response=value}});
   
   last=response;return mutate(response);
 }};
 return {consume:createConsumeTransport(cfg),cfg,getLast:()=>last,calls:()=>calls};
}
test("signed consume transport v2 reaches actual pinned authority, 16 concurrent calls activate exactly once",async()=>{
 const ledger=runtime(),f=stageFixture(fixture(),ledger),t=transportFixture(ledger);
 try{f.consume=t.consume;const results=await Promise.all(Array.from({length:16},()=>rehearseStagedPublisher(f)));
 assert.equal(results.filter(x=>x.ok).length,1);assert.deepEqual(f.attempts,["upload","activate"]);assert.equal(t.calls(),16);
 }finally{ledger.close()}
});
test("verified-only receipt, forged signature and wrong request correlation do not activate",async()=>{
 for(const mutate of [
  e=>seal(responder,{...JSON.parse(e.payload),decision:"verified"}),
  e=>({...e,signature:"A".repeat(86)}),
  e=>seal(responder,{...JSON.parse(e.payload),id:"f".repeat(64)}),
  e=>seal(responder,{...JSON.parse(e.payload),requestDigest:"f".repeat(64)})
 ]){
  const ledger=runtime(),f=stageFixture(fixture(),ledger);
  try{f.consume=transportFixture(ledger,mutate).consume;assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.attempts,[])}finally{ledger.close()}
 }
});
test("lost signed receipt after actual consumption blocks activation and persists across restart",async()=>{
 const folder=mkdtempSync(tmpdir()+"/argos-transport-"),path=folder+"/state",r=fixture();let ledger=runtime(path);
 try{const f=stageFixture(r,ledger);f.consume=transportFixture(ledger,()=>{throw Error("network interrupted")}).consume;
 assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.attempts,[]);
 ledger.close();ledger=runtime(path);const retry=stageFixture(r,ledger);retry.consume=transportFixture(ledger).consume;
 assert.equal((await rehearseStagedPublisher(retry)).ok,false);assert.deepEqual(retry.attempts,[]);
 }finally{ledger.close();rmSync(folder,{recursive:true,force:true})}
});
test("replayed valid receipt from a different request cannot grant a second activation",async()=>{
 const ledger=runtime(),f=stageFixture(fixture(),ledger),t=transportFixture(ledger);
 try{f.consume=t.consume;assert.equal((await rehearseStagedPublisher(f)).ok,true);
 const next=stageFixture(fixture(),ledger);next.consume=createConsumeTransport({...t.cfg,exchange:async()=>t.getLast()});
 assert.equal((await rehearseStagedPublisher(next)).ok,false);assert.deepEqual(next.attempts,[]);
 }finally{ledger.close()}
});
test("transport broker rejects unsigned request before authority effect",async()=>{
 let called=0;
 await assert.rejects(processConsumeTransport({envelope:{payload:"{}",signature:"A".repeat(86)},requestKey:pub(requester),receiptKey:pub(responder),claim:async()=>true,check:async()=>{called++;return true},signReceipt:async p=>seal(responder,p)}));
 assert.equal(called,0);
});

test("queue adapter sends once and acknowledges only independently authenticated correlated receipt",async()=>{
 const ledger=runtime(),f=stageFixture(fixture(),ledger),t=transportFixture(ledger);let reply, pushes=0,acks=0;
 const q={pushRequest:async e=>{pushes++;reply=await t.cfg.exchange(e);return true},pullReceipt:async()=>({lease:"lease",envelope:reply}),ackReceipt:async l=>{assert.equal(l,"lease");acks++;return true}};
 try{f.consume=createConsumeTransport({...t.cfg,exchange:makeQueueExchange(q,{persistRequest:async()=>true,persistReceipt:async()=>true,persistAck:async()=>true})});assert.equal((await rehearseStagedPublisher(f)).ok,true);assert.equal(pushes,1);assert.equal(acks,1)}finally{ledger.close()}
});
test("queue adapter does not acknowledge forged receipt or repeat submission",async()=>{
 const ledger=runtime(),f=stageFixture(fixture(),ledger),t=transportFixture(ledger);let reply,pushes=0,acks=0;
 const q={pushRequest:async e=>{pushes++;reply=await t.cfg.exchange(e);return true},pullReceipt:async()=>({lease:"lease",envelope:{...reply,signature:"A".repeat(86)}}),ackReceipt:async()=>{acks++;return true}};
 try{f.consume=createConsumeTransport({...t.cfg,exchange:makeQueueExchange(q,{persistRequest:async()=>true,persistReceipt:async()=>true,persistAck:async()=>true})});assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.equal(pushes,1);assert.equal(acks,0);assert.deepEqual(f.attempts,[])}finally{ledger.close()}
});

test("exact independent v2 transport claim survives SQLite restart, same envelope and rewrapped nonce denied",async()=>{
 const folder=mkdtempSync(tmpdir()+"/argos-transport-claim-"),path=folder+"/state";let ledger=runtime(path),envelope;
 try{
  const f=stageFixture(fixture(),ledger),t=transportFixture(ledger);
  f.consume=createConsumeTransport({...t.cfg,exchange:async e=>{envelope=e;return t.cfg.exchange(e)}});
  assert.equal((await rehearseStagedPublisher(f)).ok,true);assert.ok(envelope);
  ledger.close();ledger=runtime(path);
  const params={envelope,requestKey:pub(requester),pin:pub(a),attestor:pub(b),storage:ledger.storage,check:ledger.consume};
  assert.equal(await processConsumeV2(params),null);
  const same=JSON.parse(envelope.payload);same.id=randomBytes(32).toString("hex");
  assert.equal((await processConsumeV2({...params,envelope:seal(requester,same)})).decision,"denied");
  assert.equal(ledger.storage.sql.exec("SELECT count(*) AS n FROM queue_seen").toArray()[0].n,2);
 }finally{ledger.close();rmSync(folder,{recursive:true,force:true})}
});

// Exercise the exact independently pinned HTTP client, including its wire
// decoder. Injected fetch handles every call locally; no account access.
function httpFixture(ledger,mode="ok"){
 const f=stageFixture(fixture(),ledger),t=transportFixture(ledger),calls=[];
 const req="1".repeat(32),res="2".repeat(32),token="fixture-not-a-credential",prefix="https://api.cloudflare.com/client/v4/accounts/"+"f".repeat(32)+"/queues/";
 let reply;
 const response=result=>Response.json({success:true,errors:[],result});
 const client=queueClientFixture(async(url,options)=>{
  assert.equal(options.method,"POST");assert.equal(options.redirect,"error");
  assert.equal(options.headers.authorization,"Bearer "+token);
  const body=JSON.parse(options.body);
  if(url===prefix+req+"/messages"){
   calls.push("push");assert.equal(body.content_type,"json");
   reply=await t.cfg.exchange(body.body);
   if(mode==="lost-push")throw Error("ambiguous submission");
   if(mode==="http-denied")return new Response(null,{status:403});
   return response({});
  }
  if(url===prefix+res+"/messages/pull"){
   calls.push("pull");assert.equal(body.batch_size,1);
   if(mode==="empty")return response({messages:[]});
   const envelope=mode==="forged"?{...reply,signature:"A".repeat(86)}:reply;
   const encoded=mode==="malformed"?"!":Buffer.from(JSON.stringify(envelope)).toString("base64");
   return response({messages:[{lease_id:"test-lease",metadata:{"CF-Content-Type":"json"},body:encoded}]});
  }
  if(url===prefix+res+"/messages/ack"){
   calls.push("ack");assert.deepEqual(body,{acks:[{lease_id:"test-lease"}],retries:[]});
   return response({ackCount:mode==="bad-ack"?0:1,retryCount:0});
  }
  throw Error("unexpected request");
 });
 f.consume=createConsumeTransport({...t.cfg,exchange:makeQueueExchange(client,{persistRequest:async()=>true,persistReceipt:async()=>true,persistAck:async()=>true,pollMs:100,maxPolls:2})});
 return {f,calls};
}
test("actual pinned HTTP queue client: base64 wire receipt, SQLite consumption and one staged effect",async()=>{
 const ledger=runtime();try{const {f,calls}=httpFixture(ledger);assert.equal((await rehearseStagedPublisher(f)).ok,true);assert.deepEqual(calls,["push","pull","ack"]);assert.deepEqual(f.attempts,["upload","activate"])}finally{ledger.close()}
});
for(const [mode,expected] of Object.entries({"lost-push":["push"],"http-denied":["push"],"forged":["push","pull"],"malformed":["push","pull"],"bad-ack":["push","pull","ack"],"empty":["push","pull","pull"]})){
 test("actual pinned HTTP transport denies "+mode+" without retry or effect",async()=>{
  const ledger=runtime();try{const {f,calls}=httpFixture(ledger,mode);assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(calls,expected);assert.deepEqual(f.attempts,[])}finally{ledger.close()}
 });
}
test("queue exchange rejects unbounded polling configuration",()=>{
 const client={pushRequest:async()=>true,pullReceipt:async()=>null,ackReceipt:async()=>true};
 for(const maxPolls of [0,21,1.5,Infinity])assert.throws(()=>makeQueueExchange(client,{persistRequest:async()=>true,persistReceipt:async()=>true,persistAck:async()=>true,maxPolls}),/invalid queue interface/);
});

test("production queue client rejects synthetic account before any network call",async()=>{
 let calls=0;
 const q=queueClient({account:"f".repeat(32),requestQueue:"1".repeat(32),responseQueue:"2".repeat(32),token:"fixture-not-a-credential",fetcher:async()=>{calls++;throw Error("unexpected network")}});
 await assert.rejects(q.pullReceipt(),/ARGOS HOLD/);assert.equal(calls,0);
});
test("native signer denies mismatched private receipt key before ledger consumption",async()=>{
 const ledger=runtime();let consumed=0,replied=0;
 try {
  const f=stageFixture(fixture(),ledger),t=transportFixture(ledger);
  f.consume=createConsumeTransport({...t.cfg,exchange:async envelope=>{
   await assert.rejects(nativeConsume({envelope,requestKey:pub(requester),pin:pub(a),attestor:pub(b),
    receiptKey:pub(responder),receiptPrivate:requester.privateKey.export({type:"pkcs8",format:"der"}).toString("base64"),
    consume:async()=>{consumed++;return null},reply:async()=>{replied++}}));return null;
  }});
  assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.equal(consumed,0);assert.equal(replied,0);assert.deepEqual(f.attempts,[]);
 }finally{ledger.close()}
});
