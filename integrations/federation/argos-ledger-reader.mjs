import assert from "node:assert/strict";
import { verifyVerdict } from "./argos-verdict.mjs";
// This module only reads evidence. A trusted external runner must supply an independently
// protected ledger URL, pinned Ed25519 key, expected CI digests and revocation state.
// Never trust a candidate branch to configure its own authority or required check.
export async function readReleaseVerdict({ledgerBase,publicKey,expected,fetcher=fetch,now=Date.now()}){
  assert(/^[a-f0-9]{40}$/.test(expected.headSha),"Invalid head");
  assert(/^[a-f0-9]{40}$/.test(expected.baseSha),"Invalid base");
  const base=new URL(ledgerBase);
  assert.equal(base.protocol,"https:");
  assert.equal(base.hostname,"raw.githubusercontent.com");
  assert(!base.username&&!base.password&&!base.search&&!base.hash&&!base.port);
  const parts=base.pathname.split("/").filter(Boolean);
  assert.equal(parts.length,3,"Expected owner/repository/immutable commit");
  assert(/^[a-f0-9]{40}$/.test(parts[2]),"Ledger ref must be immutable");
  assert(parts.slice(0,2).join("/")!==expected.repository,"Ledger must be separate from candidate repository");
  const url=new URL(base.href.replace(/\/$/,"")+"/verdicts/"+expected.pr+"/"+expected.headSha+".json");
  const response=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(10000),headers:{Accept:"application/json"}});
  assert.equal(response.status,200,"Verdict unavailable");
  const body=await response.text();
  assert(body.length<=131072,"Oversized verdict");
  return verifyVerdict(JSON.parse(body),publicKey,expected,now);
}
