import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FROZEN_RELEASE,AUTHORITY_ACCOUNT_PIN,PUBLISHER_ACCOUNT_PIN,OFFLINE_CUSTODIAN_PIN,assertCommissioningBinding,assertProductionCommissioningBinding} from '../scripts/argos-production-binding.mjs';
const nominal=()=>({policy:{...FROZEN_RELEASE},verdictFingerprint:OFFLINE_CUSTODIAN_PIN,publisherAccountFingerprint:PUBLISHER_ACCOUNT_PIN,authorityAccountFingerprint:AUTHORITY_ACCOUNT_PIN});
test('exact public freeze pins agree (binding check only; NOT a release authorization)',()=>assert.equal(assertCommissioningBinding(nominal()),true));
for(const field of Object.keys(FROZEN_RELEASE)){
 test('reject changed or missing '+field,()=>{
  const base=nominal(),changed=typeof base.policy[field]==='string'?'0'.repeat(base.policy[field].length):999;
  assert.throws(()=>assertCommissioningBinding({...base,policy:{...base.policy,[field]:changed}}));
  delete base.policy[field];assert.throws(()=>assertCommissioningBinding(base));
 });
}
for(const field of ['verdictFingerprint','publisherAccountFingerprint','authorityAccountFingerprint']){
 test('reject substituted or missing '+field,()=>{
  const base=nominal();
  assert.throws(()=>assertCommissioningBinding({...base,[field]:'0'.repeat(64)}));
  delete base[field];assert.throws(()=>assertCommissioningBinding(base));
 });
}
test('reject cross-account credential confusion even with signed policy-like shape',()=>{
 const x=nominal();assert.throws(()=>assertCommissioningBinding({...x,publisherAccountFingerprint:AUTHORITY_ACCOUNT_PIN,authorityAccountFingerprint:PUBLISHER_ACCOUNT_PIN}));
 assert.throws(()=>assertProductionCommissioningBinding({...FROZEN_RELEASE,publisherAccount:'1'.repeat(32),queueAccount:'2'.repeat(32)},{verdict:{sha256:OFFLINE_CUSTODIAN_PIN}}));
 assert.throws(()=>assertProductionCommissioningBinding({...FROZEN_RELEASE,publisherAccount:'1'.repeat(32),queueAccount:'1'.repeat(32)},{verdict:{sha256:OFFLINE_CUSTODIAN_PIN}}));
});
test('publisher applies fixed independently recorded pin before network; HOLD intact',()=>{
 const src=readFileSync(new URL('../scripts/argos-owner-production.mjs',import.meta.url),'utf8');
 const workflow=readFileSync(new URL('../.github/workflows/argos-protected-production-release.yml',import.meta.url),'utf8');
 assert.match(src,/assertProductionCommissioningBinding\(p,pins\)/);
 assert.match(src,/expectedAccountSha256:AUTHORITY_ACCOUNT_PIN/);
 assert.doesNotMatch(src,/expectedAccountSha256:sha256\(a\.p\.queueAccount\)/);
 assert.match(workflow,/ARGOS HOLD: production DEPLOY is not connected/);
 assert.match(workflow,/ARGOS HOLD: production ROLLBACK is not connected/);
});
