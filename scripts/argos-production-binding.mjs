// Protected commissioning binding for the independently reviewed PR 171 only.
// Public pin values derived from the independent ledger and existing scope preflight.
// This file is not a verdict. It cannot sign, consume, publish, or alter trust.
import {createHash} from 'node:crypto';
export const AUTHORITY_ACCOUNT_PIN='af30ed3e39d2c7dabb01437f181f91d12ad15f75687e9be0d08a9c3aad23988b';
export const PUBLISHER_ACCOUNT_PIN='2ad18e2b4a3483a696884e95f6d9a79818d0dd1d58b5ecd9ee9c1233aa30f7f5';
export const OFFLINE_CUSTODIAN_PIN='819deea2db70ddf58efa9e15b07b746299f2b1916c7c906dd4be6583800b783c';
export const FROZEN_RELEASE=Object.freeze({
 pr:171,headSha:'1eec13599c7cbd72aa43a0182a2b5961282b6dff',
 baseSha:'89a53996f85372548bfe98e6d086382cd7e4d60c',
 mergeSha:'4cf975f6bcf902f0aebc4b019fbe1b52f2a8abab',
 target:'github',environment:'production',action:'DEPLOY',targetVersionId:null,
 artifact:'f52cbe28dfd85c4801e9691b6ebe8a3eed05228214e9f56973e3ac24792ef92c',
 metadataSha256:'a656c0548c8ebc38cb397b3465c733cfaa190394bfb89c2522f2d4be50fc2ebb'
});
const sha=x=>createHash('sha256').update(x).digest('hex');
const must=x=>{if(!x)throw Error('ARGOS HOLD: commissioning binding mismatch')};
const account=x=>typeof x==='string'&&/^[0-9a-f]{32}$/.test(x);
export function assertCommissioningBinding({policy,verdictFingerprint,publisherAccountFingerprint,authorityAccountFingerprint}={}){
 must(policy!==null&&typeof policy==='object'&&Object.entries(FROZEN_RELEASE).every(([key,value])=>Object.hasOwn(policy,key)&&policy[key]===value));
 must(verdictFingerprint===OFFLINE_CUSTODIAN_PIN);
 must(publisherAccountFingerprint===PUBLISHER_ACCOUNT_PIN&&authorityAccountFingerprint===AUTHORITY_ACCOUNT_PIN&&publisherAccountFingerprint!==authorityAccountFingerprint);
 return true;
}
// Production must derive measured fingerprints from the signed account identifiers,
// then compare them to the independently recorded pins above, never to themselves.
export function assertQueueRouting(policy,routingPins){
 must(routingPins!==null&&typeof routingPins==='object'&&!Array.isArray(routingPins)&&Object.keys(routingPins).sort().join('|')==='authorityAccountSha256|receiptQ|requestQ|schema');
 must(routingPins.schema==='argos-routing-pins-v1'&&routingPins.authorityAccountSha256===AUTHORITY_ACCOUNT_PIN);
 must(account(routingPins.requestQ)&&account(routingPins.receiptQ)&&routingPins.requestQ!==routingPins.receiptQ);
 must(policy?.requestQ===routingPins.requestQ&&policy?.receiptQ===routingPins.receiptQ);
 return true;
}
export function assertProductionCommissioningBinding(policy,pins,routingPins){
 must(account(policy?.publisherAccount)&&account(policy?.queueAccount)&&policy.publisherAccount!==policy.queueAccount);
 assertQueueRouting(policy,routingPins);
 return assertCommissioningBinding({policy,verdictFingerprint:pins?.verdict?.sha256,publisherAccountFingerprint:sha(policy.publisherAccount),authorityAccountFingerprint:sha(policy.queueAccount)});
}
