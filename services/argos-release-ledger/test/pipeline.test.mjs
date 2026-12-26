import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {executeProtectedRelease} from "../../../scripts/argos-protected-pipeline.mjs";
const f=JSON.parse(await readFile(process.env.ARGOS_TEST_FIXTURE,"utf8"));
const artifact=Buffer.from("test-only artifact");
const authority={environment:"local-test",issuer:"isolated-test-issuer",publicKeyPem:f.publicKeyPem};
const ledger={async consume(command){
  const response=await fetch("http://127.0.0.1:8792/consume",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(command),signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error("ledger unavailable");
  return response.json();
}};
let ready=false;
for(let i=0;i<60;i++){try{if((await fetch("http://127.0.0.1:8792/ready")).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,1000));}
assert.equal(ready,true,"local ledger not ready");
const calls=[];
const publisher={async deploy(p){calls.push(["DEPLOY",p]);},async rollback(p){calls.push(["ROLLBACK",p]);}};
const run=(command,extra={})=>executeProtectedRelease({command,artifact,authority,ledger,publisher,...extra});
if(process.env.ARGOS_PHASE==="seed"){
  test("pipeline rejects missing, forged, expired, wrong SHA, digest, operation, target and tampered bytes before effects",async()=>{
    const before=calls.length;
    for(const command of [null,{...f.pipelineDeploy,receipt:null},...f.invalid,{...f.pipelineRollback,targetVersionId:"wrong"}])
      assert.equal((await run(command)).ok,false);
    assert.equal((await run(f.pipelineDeploy,{artifact:Buffer.from("tampered")})).ok,false);
    assert.equal((await run(f.pipelineDeploy,{authority:{environment:"local-test"}})).ok,false);
    assert.equal((await run({...f.pipelineDeploy,environment:"production"})).reason,"argos_hold_production");
    assert.equal(calls.length,before);
  });
  test("DEPLOY consumes real SQLite receipt before single isolated effect, never ROLLBACK",async()=>{
    const before=calls.length;
    assert.equal((await run(f.pipelineDeploy)).ok,true);
    assert.equal((await run(f.pipelineDeploy)).reason,"receipt_already_consumed");
    assert.equal(calls.length,before+1);
    assert.equal(calls.at(-1)[0],"DEPLOY");
    assert.deepEqual(calls.at(-1)[1].artifact,artifact);
  });
  test("ROLLBACK consumes separate receipt for exact version, never DEPLOY",async()=>{
    const before=calls.length;
    assert.equal((await run(f.pipelineRollback)).ok,true);
    assert.equal((await run(f.pipelineRollback)).reason,"receipt_already_consumed");
    assert.equal(calls.length,before+1);
    assert.equal(calls.at(-1)[0],"ROLLBACK");
    assert.equal(calls.at(-1)[1].targetVersionId,"test-version-002");
  });
  test("concurrent full pipeline only invokes publisher once",async()=>{
    const before=calls.length;
    const outcomes=await Promise.all(Array.from({length:12},()=>run(f.pipelineRace)));
    assert.equal(outcomes.filter(x=>x.ok).length,1);
    assert.equal(outcomes.filter(x=>x.reason==="receipt_already_consumed").length,11);
    assert.equal(calls.length,before+1);
  });
  test("lost ledger reply after durable commit prevents effect and replay",async()=>{
    const before=calls.length;
    const lost={async consume(c){assert.equal((await ledger.consume(c)).ok,true);throw Error("simulated network interruption");}};
    assert.equal((await run(f.pipelineLost,{ledger:lost})).reason,"ledger_unavailable_reconcile");
    assert.equal((await run(f.pipelineLost)).reason,"receipt_already_consumed");
    assert.equal(calls.length,before);
  });
  test("publisher failure consumes receipt permanently; retry denied",async()=>{
    let attempts=0;
    assert.equal((await run(f.pipelineFailure,{publisher:{async deploy(){attempts++;throw Error("simulated failure");}}})).reason,"publisher_failed_reconcile");
    assert.equal((await run(f.pipelineFailure)).reason,"receipt_already_consumed");
    assert.equal(attempts,1);
  });
  test("missing, unbound or malformed ledger response cannot invoke publisher",async()=>{
    const before=calls.length;
    for(const answer of [null,{ok:true},{ok:true,record:{state:"consumed"}},{ok:false}]){
      assert.equal((await run(f.pipelineDeploy,{ledger:{async consume(){return answer;}}})).ok,false);
    }
    assert.equal(calls.length,before);
  });
}else if(process.env.ARGOS_PHASE==="recover"){
  test("after complete runtime restart all full-pipeline receipts remain consumed; no effects",async()=>{
    for(const command of [f.pipelineDeploy,f.pipelineRollback,f.pipelineRace,f.pipelineLost,f.pipelineFailure])
      assert.equal((await run(command)).reason,"receipt_already_consumed");
    assert.equal(calls.length,0);
  });
}else throw Error("unknown test phase");
