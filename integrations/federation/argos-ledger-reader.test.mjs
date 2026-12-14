import test from "node:test";
import assert from "node:assert/strict";
import {readReleaseVerdict} from "./argos-ledger-reader.mjs";
const expected={repository:"voceassociation/github",pr:152,headSha:"a".repeat(40),baseSha:"b".repeat(40)};
const base="https://raw.githubusercontent.com/independent-auditor/ledger/"+"c".repeat(40);
test("reject missing verdict and preserve exact SHA path",async()=>{
 await assert.rejects(readReleaseVerdict({ledgerBase:base,expected,fetcher:async url=>{
  assert.equal(url.pathname,"/independent-auditor/ledger/"+"c".repeat(40)+"/verdicts/152/"+expected.headSha+".json");
  return {status:404};
 }}),/Verdict unavailable/);
});
test("reject mutable refs, same-repository ledger, and foreign hosts",async()=>{
 for(const ledgerBase of [base.replace("c".repeat(40),"main"),base.replace("independent-auditor/ledger","voceassociation/github"),base.replace("raw.githubusercontent.com","example.com")])
  await assert.rejects(readReleaseVerdict({ledgerBase,expected,fetcher:async()=>assert.fail("No fetch allowed")}));
});
