import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {rehearseStagedPublisher} from './argos-staged-publisher.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const baseline='11111111-1111-1111-1111-111111111111';
const next='22222222-2222-2222-2222-222222222222';
const deploymentId='33333333-3333-3333-3333-333333333333';
function fixture(){
 const artifact=Buffer.from('isolated-test-payload');
 const binding={pr:173,headSha:'a'.repeat(40),baseSha:'b'.repeat(40),mergeSha:'c'.repeat(40),target:'github',
  action:'DEPLOY',environment:'production',targetVersionId:null,artifact:digest(artifact)};
 // Structural fixtures ONLY, never accepted by a real signature verifier.
 const payload=JSON.stringify({...binding,verdict:'PASS',nonce:'d'.repeat(32),expiresAt:new Date(Date.now()+60000).toISOString()});
 const release={...binding,environment:'local-test',verdict:{payload},trust:{payload:JSON.stringify({...binding,releaseDigest:digest(payload),until:Date.now()+60000})}};
 let active=baseline;const calls=[];
 const provider={activeVersion:async()=>active,uploadVersion:async x=>{calls.push('upload');return {versionId:next,digest:x.digest,target:x.target}},
  activateVersion:async x=>{calls.push('activate');active=x.versionId;return {deploymentId,versionId:active}}};
 return {release,artifact,provider,expectedActiveVersionId:baseline,consume:async()=>true,calls};
}
test('isolated staged version activation and receipt',async()=>{const f=fixture();const r=await rehearseStagedPublisher(f);assert.equal(r.ok,true);assert.equal(r.receipt.versionId,next);assert.deepEqual(f.calls,['upload','activate']);});
test('no provider effect without independent consumption',async()=>{const f=fixture();f.consume=async()=>false;assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.calls,[]);});
test('network interruption at consume fails closed',async()=>{const f=fixture();f.consume=async()=>{throw Error('lost response')};assert.equal((await rehearseStagedPublisher(f)).reason,'consume_unknown_reconcile');assert.deepEqual(f.calls,[]);});
test('tampered artifact fails before upload',async()=>{const f=fixture();f.artifact=Buffer.from('tampered');assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.calls,[]);});
test('wrong staged digest cannot activate',async()=>{const f=fixture();f.provider.uploadVersion=async()=>({versionId:next,digest:'0'.repeat(64),target:'github'});assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.calls,[]);});
test('unexpected active version prevents upload',async()=>{const f=fixture();f.provider.activeVersion=async()=>next;assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.calls,[]);});
test('ambiguous activation does not retry or roll back',async()=>{const f=fixture();f.provider.activateVersion=async()=>{f.calls.push('activate');throw Error('lost response')};assert.equal((await rehearseStagedPublisher(f)).reason,'publisher_unknown_reconcile');assert.deepEqual(f.calls,['upload','activate']);});
test('production and rollback denied',async()=>{for(const change of [{environment:'production'},{action:'ROLLBACK'}]){const f=fixture();Object.assign(f.release,change);assert.equal((await rehearseStagedPublisher(f)).ok,false);assert.deepEqual(f.calls,[]);}});
