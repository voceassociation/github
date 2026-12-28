import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const fixture=JSON.parse(await readFile(process.env.ARGOS_TEST_FIXTURE,"utf8"));
const base="http://127.0.0.1:8792";
async function consume(command){const r=await fetch(base+"/consume",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(command)});assert.equal(r.status,200);return r.json();}
async function status(id){const r=await fetch(base+"/status?id="+encodeURIComponent(id));return r.json();}
let ready=false;
for(let i=0;i<60;i++){try{if((await fetch(base+"/ready")).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,1000));}
assert.equal(ready,true,"Wrangler/Miniflare runtime did not start");
if(process.env.ARGOS_PHASE==="seed"){
 test("reject forged, expired, wrong SHA, digest and operation",async()=>{
  for(const command of fixture.invalid) assert.equal((await consume(command)).ok,false);
 });
 test("concurrent SQLite consume permits exactly one of twelve attempts",async()=>{
  const outcomes=await Promise.all(Array.from({length:12},()=>consume(fixture.deploy)));
  assert.equal(outcomes.filter(r=>r.ok).length,1);
  assert.equal(outcomes.filter(r=>r.reason==="receipt_already_consumed").length,11);
  assert.equal((await status(fixture.deploy.receipt.payload.receipt_id)).record.state,"consumed");
 });
 test("rollback must match exact version and separate receipt",async()=>{
  assert.equal((await consume({...fixture.rollback,targetVersionId:"wrong-version"})).ok,false);
  assert.equal((await consume(fixture.rollback)).ok,true);
 });
 test("lost response leaves receipt consumed, never automatically retryable",async()=>{
  const response=await fetch(base+"/consume",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(fixture.lost)});
  assert.equal(response.status,200);
  await response.body.cancel();
  assert.equal((await status(fixture.lost.receipt.payload.receipt_id)).record.state,"consumed");
  assert.equal((await consume(fixture.lost)).reason,"receipt_already_consumed");
 });
}else if(process.env.ARGOS_PHASE==="recover"){
 test("SQLite records survive complete Wrangler shutdown and restart",async()=>{
  for(const command of [fixture.deploy,fixture.rollback,fixture.lost]){
   const record=(await status(command.receipt.payload.receipt_id)).record;
   assert.equal(record.state,"consumed");
   assert.equal(record.action,command.action);
   assert.equal(record.subjectSha,command.subjectSha);
   assert.equal(record.artifactDigest,command.artifactDigest);
   assert.equal((await consume(command)).reason,"receipt_already_consumed");
  }
 });
 test("fresh authorization after recovery consumes exactly once",async()=>{
  assert.equal((await consume(fixture.fresh)).ok,true);
  assert.equal((await consume(fixture.fresh)).reason,"receipt_already_consumed");
 });
}else throw Error("unknown test phase");
