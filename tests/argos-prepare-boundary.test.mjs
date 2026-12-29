import {test} from 'node:test';
import assert from 'node:assert/strict';
import {providerOperationAllowed,preparedReleaseMinimumMs,authenticateAssetPrepare,authenticatePreparedProduction} from '../scripts/argos-owner-production.mjs';
const w='/workers/scripts/github';
test('PREPARE and RELEASE have disjoint write capabilities, no direct publish route',()=>{
 const assets=[w+'/assets-upload-session','/workers/assets/upload?base64=true'];
 const deploy=[w+'/versions',w+'/deployments'];
 for(const r of assets){assert.equal(providerOperationAllowed('PREPARE',r,'POST'),true);assert.equal(providerOperationAllowed('RELEASE',r,'POST'),false)}
 for(const r of deploy){assert.equal(providerOperationAllowed('PREPARE',r,'POST'),false);assert.equal(providerOperationAllowed('RELEASE',r,'POST'),true)}
 for(const phase of ['PREPARE','RELEASE']){
  for(const r of [w,w+'/settings',w+'/routes',w+'/previews','/queues/another/messages','/workers/scripts/another/assets-upload-session']){
   for(const method of ['PUT','PATCH','DELETE','POST'])assert.equal(providerOperationAllowed(phase,r,method),false);
  }
 }
 assert.equal(providerOperationAllowed('invalid',w+'/deployments','GET'),false);
});
test('Prepared release envelope fits 300s without relaxing trust validity',()=>{
 assert.equal(preparedReleaseMinimumMs(),230000);
 assert.equal(preparedReleaseMinimumMs()+25000,255000);
 assert.ok(preparedReleaseMinimumMs()+25000<300000);
});
test('No independent inputs, no authorization; never invoke provider',()=>{
 assert.throws(()=>authenticateAssetPrepare({}));
 assert.throws(()=>authenticatePreparedProduction({}));
});
