import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign} from "node:crypto";
import {verifyVerdict} from "./argos-verdict.mjs";
const {privateKey,publicKey}=generateKeyPairSync("ed25519");
const pem=publicKey.export({type:"spki",format:"pem"});
const now=Date.parse("2026-12-14T12:00:00Z");
const expected={repository:"voceassociation/github",pr:152,headSha:"a".repeat(40),baseSha:"b".repeat(40),ci:[{runId:"123",conclusion:"success",artifactSha256:"c".repeat(64)}],revocationChecked:true,revokedNonces:[]};
const verdict={schema:"voce-argos-release-v1",repository:expected.repository,pr:152,headSha:expected.headSha,baseSha:expected.baseSha,ci:expected.ci,verdict:"PASS",scope:"durable-rotation-release",anomalies:[],evidence:["https://github.com/voceassociation/github/actions/runs/123"],nonce:"d".repeat(32),issuedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+1000).toISOString()};
function signed(v){const payload=JSON.stringify(v);return {payload,signature:sign(null,Buffer.from(payload),privateKey).toString("base64url")};}
test("valid signed verdict",()=>assert.equal(verifyVerdict(signed(verdict),pem,expected,now).verdict,"PASS"));
test("reject stale, wrong SHA, missing CI, unresolved anomaly, wrong scope",()=>{for(const patch of [{expiresAt:new Date(now-1).toISOString()},{headSha:"f".repeat(40)},{ci:[]},{anomalies:["open"]},{scope:"other"},{verdict:"HOLD"}])assert.throws(()=>verifyVerdict(signed({...verdict,...patch}),pem,expected,now));});
test("reject forged signature, missing revocation check and revoked nonce",()=>{const e=signed(verdict);assert.throws(()=>verifyVerdict({...e,payload:e.payload+" "},pem,expected,now));assert.throws(()=>verifyVerdict(e,pem,{...expected,revocationChecked:false},now));assert.throws(()=>verifyVerdict(e,pem,{...expected,revokedNonces:[verdict.nonce]},now));});
