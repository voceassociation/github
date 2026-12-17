import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign} from "node:crypto";
import {releaseGate,verifyReleaseContext,assertArgosKey} from "./argos-release-gate.mjs";
const now=Date.parse("2026-12-14T12:00:00Z");
function fixture(){
 const {privateKey,publicKey}=generateKeyPairSync("ed25519");
 const expected={repository:"voceassociation/github",pr:152,headSha:"a".repeat(40),baseSha:"b".repeat(40),ci:[{runId:"1",conclusion:"success",artifactSha256:"c".repeat(64)},{runId:"2",conclusion:"success",artifactSha256:"d".repeat(64)}],revocationChecked:true,revokedNonces:[]};
 const v={...expected,schema:"voce-argos-release-v1",verdict:"PASS",scope:"durable-rotation-release",anomalies:[],evidence:["https://github.com/example/test"],nonce:"e".repeat(32),issuedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+1000).toISOString()};
 const payload=JSON.stringify(v);
 const envelope={payload,signature:sign(null,Buffer.from(payload),privateKey).toString("base64url")};
 const env={ARGOS_LEDGER_BASE:"https://raw.githubusercontent.com/Romaineuillet/voce-argos-ledger/"+"f".repeat(40),ARGOS_PUBLIC_KEY:publicKey.export({type:"spki",format:"pem"}),ARGOS_EXPECTED_CONTEXT:JSON.stringify(expected)};
 return {env,envelope,expected};
}
const response=envelope=>async()=>({status:200,text:async()=>JSON.stringify(envelope)});
test("test-only signed verdict passes exact context",async()=>{const {env,envelope}=fixture();assert.equal((await verifyReleaseContext(env,response(envelope),now)).verdict,"PASS");});
test("missing protected configuration blocks before fetch",async()=>{await assert.rejects(verifyReleaseContext({},async()=>assert.fail("No fetch"),now),/Missing protected configuration/);});
test("duplicate CI proof and wrong head are rejected",async()=>{
 const {env,envelope,expected}=fixture();
 await assert.rejects(verifyReleaseContext({...env,ARGOS_EXPECTED_CONTEXT:JSON.stringify({...expected,ci:[expected.ci[0],expected.ci[0]]})},response(envelope),now),/Duplicate CI proof/);
 await assert.rejects(verifyReleaseContext({...env,ARGOS_EXPECTED_CONTEXT:JSON.stringify({...expected,headSha:"0".repeat(40)})},response(envelope),now));
});
test("missing ledger, revoked verdict and forged signature block release",async()=>{
 const {env,envelope,expected}=fixture();
 await assert.rejects(verifyReleaseContext(env,async()=>({status:404}),now),/Verdict unavailable/);
 await assert.rejects(verifyReleaseContext({...env,ARGOS_EXPECTED_CONTEXT:JSON.stringify({...expected,revokedNonces:["e".repeat(32)]})},response(envelope),now),/Revoked verdict/);
 await assert.rejects(verifyReleaseContext(env,response({...envelope,signature:"AAAA"}),now),/Invalid ARGOS signature/);
});

test("reject other ledger owners and mutable references before fetch",async()=>{
 const {env}=fixture();
 for(const base of ["https://raw.githubusercontent.com/voceassociation/github/"+"f".repeat(40),"https://raw.githubusercontent.com/Romaineuillet/voce-argos-ledger/main"]){
  await assert.rejects(verifyReleaseContext({...env,ARGOS_LEDGER_BASE:base},async()=>assert.fail("No fetch"),now),/Untrusted ARGOS ledger/);
 }
});

test("production entrypoint pins Mac custodian key and rejects fixture keys",async()=>{
 const pem="-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAu+Wcha8oTzx4cfllCDdmgin86mWUMF5xcgbgRjNC7Bg=\n-----END PUBLIC KEY-----\n";
 assert.equal(assertArgosKey(pem).asymmetricKeyType,"ed25519");
 const {env}=fixture();
 await assert.rejects(releaseGate(env,async()=>assert.fail("No fetch"),now),/Unexpected ARGOS key fingerprint/);
 await assert.rejects(releaseGate({...env,ARGOS_PUBLIC_KEY:pem},async()=>({status:404}),now),/Verdict unavailable/);
});
