import { verify, createPublicKey } from "node:crypto";
import assert from "node:assert/strict";
// The caller must obtain the trust root and expected context from outside the candidate branch.
const sha=/^[a-f0-9]{40}$/;
const digest=/^[a-f0-9]{64}$/;
export function verifyVerdict(envelope, trustedPublicKey, expected, now=Date.now()){
  assert(envelope && typeof envelope.payload==="string" && typeof envelope.signature==="string","Missing verdict");
  assert(envelope.payload.length<=65536 && /^[A-Za-z0-9_-]+$/.test(envelope.signature),"Invalid envelope");
  const key=createPublicKey(trustedPublicKey);
  assert.equal(key.asymmetricKeyType,"ed25519");
  assert(verify(null,Buffer.from(envelope.payload),key,Buffer.from(envelope.signature,"base64url")),"Invalid ARGOS signature");
  const v=JSON.parse(envelope.payload);
  assert.equal(v.schema,"voce-argos-release-v1");
  assert.equal(v.repository,expected.repository);
  assert.equal(v.pr,expected.pr);
  for(const k of ["headSha","baseSha"]){assert(sha.test(v[k]));assert.equal(v[k],expected[k]);}
  assert.equal(v.verdict,"PASS");
  assert.equal(v.scope,"durable-rotation-release");
  assert(Array.isArray(v.anomalies)&&v.anomalies.length===0,"Unresolved anomalies");
  assert(Array.isArray(v.ci)&&v.ci.length>0);
  assert.deepEqual(v.ci,expected.ci);
  for(const c of v.ci){assert(/^\d+$/.test(String(c.runId)));assert.equal(c.conclusion,"success");assert(digest.test(c.artifactSha256));}
  assert(Array.isArray(v.evidence)&&v.evidence.length>0&&v.evidence.every(x=>typeof x==="string"&&x.startsWith("https://github.com/")));
  assert(typeof v.nonce==="string"&&/^[a-f0-9]{32,64}$/.test(v.nonce));
  const issued=Date.parse(v.issuedAt), expires=Date.parse(v.expiresAt);
  assert(Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,"Stale verdict");
  assert.equal(expected.revocationChecked,true,"Revocation status missing");
  assert(Array.isArray(expected.revokedNonces)&&!expected.revokedNonces.includes(v.nonce),"Revoked verdict");
  return v;
}
