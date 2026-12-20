import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { verifyRelease, verifyReceiptSet, canonicalPayload } from "../scripts/argos-verify-release.mjs";

const {publicKey,privateKey}=generateKeyPairSync("ed25519");
const pem=publicKey.export({type:"spki",format:"pem"}).toString();
const sha="a".repeat(40), artifact=Buffer.from("test-only artifact"), digest=createHash("sha256").update(artifact).digest("hex");
const base={receipt_id:"test-receipt-00000001",schema:"argos-release-verdict/v1",verdict:"PASS",issuer:"test-only-issuer",subject_sha:sha,artifact_sha256:digest,issued_at:"2026-01-01T00:00:00Z",expires_at:"2099-01-01T00:00:00Z",operation:"DEPLOY",target_version_id:null};
const receipt=(payload)=>({payload,signature:sign(null,canonicalPayload(payload),privateKey).toString("base64")});
const options=(payload=base,extra={})=>({receipt:receipt(payload),artifact,expectedSha:sha,expectedOperation:"DEPLOY",expectedTargetVersion:null,publicKeyPem:pem,expectedIssuer:"test-only-issuer",now:Date.parse("2027-01-01T00:00:00Z"),...extra});
test("accepts test-only DEPLOY receipt bound to exact SHA and artifact",()=>assert.equal(verifyRelease(options()).ok,true));
test("accepts test-only ROLLBACK only for exact target version",()=>{const p={...base,operation:"ROLLBACK",target_version_id:"version-test-17"};assert.equal(verifyRelease(options(p,{expectedOperation:"ROLLBACK",expectedTargetVersion:"version-test-17"})).ok,true)});
test("rejects missing receipt",()=>assert.equal(verifyRelease(options(null)).reason,"receipt_missing_or_malformed"));
test("rejects absent authority configuration",()=>assert.equal(verifyRelease(options(base,{publicKeyPem:""})).reason,"independent_authority_not_configured"));
test("rejects DEPLOY authorization on ROLLBACK path",()=>assert.equal(verifyRelease(options(base,{expectedOperation:"ROLLBACK",expectedTargetVersion:"v1"})).reason,"operation_mismatch"));
test("rejects ROLLBACK authorization on DEPLOY path",()=>assert.equal(verifyRelease(options({...base,operation:"ROLLBACK",target_version_id:"v1"})).reason,"operation_mismatch"));
test("rejects mismatched rollback target",()=>{const p={...base,operation:"ROLLBACK",target_version_id:"v1"};assert.equal(verifyRelease(options(p,{expectedOperation:"ROLLBACK",expectedTargetVersion:"v2"})).reason,"rollback_target_mismatch")});
test("rejects mismatched SHA",()=>assert.equal(verifyRelease(options(base,{expectedSha:"b".repeat(40)})).reason,"commit_sha_mismatch"));
test("rejects tampered artifact",()=>assert.equal(verifyRelease(options(base,{artifact:Buffer.from("tampered")})).reason,"artifact_digest_mismatch"));
test("rejects forged signature",()=>assert.equal(verifyRelease(options(base,{receipt:{payload:base,signature:Buffer.alloc(64).toString("base64")}})).reason,"signature_invalid"));
test("rejects wrong issuer",()=>assert.equal(verifyRelease(options(base,{expectedIssuer:"other"})).reason,"issuer_mismatch"));
test("rejects expired receipt",()=>assert.equal(verifyRelease(options(base,{now:Date.parse("2100-01-01")})).reason,"receipt_not_current"));

test("rejects duplicate receipt id in a replay set",()=>{const item=options();assert.equal(verifyReceiptSet([item,item]).reason,"receipt_replay")});
test("rejects receipt id already consumed",()=>assert.equal(verifyReceiptSet([options()],new Set(["test-receipt-00000001"])).reason,"receipt_replay"));
test("rejects receipt without replay id",()=>assert.equal(verifyRelease(options({...base,receipt_id:undefined})).reason,"receipt_id_invalid"));
