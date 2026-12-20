import assert from "node:assert/strict";
import {createHash,createPublicKey} from "node:crypto";
import {readReleaseVerdict} from "./argos-ledger-reader.mjs";
// Run only from independently protected infrastructure, with configuration
// obtained from that infrastructure, never from the candidate pull request.
export const ARGOS_KEY_FINGERPRINT="819deea2db70ddf58efa9e15b07b746299f2b1916c7c906dd4be6583800b783c";
export function assertArgosKey(pem){
 const key=createPublicKey(pem);
 assert.equal(key.asymmetricKeyType,"ed25519");
 assert.equal(createHash("sha256").update(key.export({type:"spki",format:"der"})).digest("hex"),ARGOS_KEY_FINGERPRINT,"Unexpected ARGOS key fingerprint");
 return key;
}
// Internal verification helper; production runner must use releaseGate.
export async function verifyReleaseContext(env,fetcher=fetch,now=Date.now()){
 for(const key of ["ARGOS_LEDGER_BASE","ARGOS_PUBLIC_KEY","ARGOS_EXPECTED_CONTEXT"])assert(typeof env[key]==="string"&&env[key].trim(),"Missing protected configuration: "+key);
 const ledger=new URL(env.ARGOS_LEDGER_BASE);
 assert.equal(ledger.origin,"https://raw.githubusercontent.com");
 assert(/^\/Romaineuillet\/voce-argos-ledger\/[a-f0-9]{40}\/?$/.test(ledger.pathname),"Untrusted ARGOS ledger repository or mutable ref");
 const expected=JSON.parse(env.ARGOS_EXPECTED_CONTEXT);
 assert.equal(expected.repository,"voceassociation/github");
 assert.equal(expected.pr,152);
 assert.equal(expected.revocationChecked,true);
 assert(Array.isArray(expected.ci)&&expected.ci.length>=2,"Both CI proofs required");
 assert.equal(new Set(expected.ci.map(c=>String(c.runId))).size,expected.ci.length,"Duplicate CI proof");
 return readReleaseVerdict({ledgerBase:env.ARGOS_LEDGER_BASE,publicKey:env.ARGOS_PUBLIC_KEY,expected,fetcher,now});
}

export async function releaseGate(env,fetcher=fetch,now=Date.now()){
 assert(typeof env.ARGOS_PUBLIC_KEY==="string"&&env.ARGOS_PUBLIC_KEY.trim(),"Missing protected configuration: ARGOS_PUBLIC_KEY");
 assertArgosKey(env.ARGOS_PUBLIC_KEY);
 return verifyReleaseContext(env,fetcher,now);
}
