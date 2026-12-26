import {executeIndependentCandidate} from './argos-independent-bridge.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);

// Isolated reference publisher. No Cloudflare credentials or network transport here.
// The independent publisher must implement the actual provider interface in its
// protected environment; the candidate account cannot authorize or activate a release.
export async function rehearseStagedPublisher({release,artifact,consume,provider,expectedActiveVersionId}){
  if(release?.environment!=='local-test')return {ok:false,reason:'argos_hold_production'};
  if(!uuid(expectedActiveVersionId)||!provider||
     ['activeVersion','uploadVersion','activateVersion'].some(n=>typeof provider[n]!=='function'))
    return {ok:false,reason:'provider_or_baseline_missing'};
  let receipt;
  let expiresAt;
  try{expiresAt=Math.min(Date.parse(JSON.parse(release.verdict.payload).expiresAt),JSON.parse(release.trust.payload).until)}catch{return {ok:false,reason:'invalid_envelope'}};
  if(!Number.isFinite(expiresAt))return {ok:false,reason:'invalid_expiry'};
  const result=await executeIndependentCandidate({release,artifact,consume,publish:async ({bytes,digest,target,headSha,nonce})=>{
    if(await provider.activeVersion({target})!==expectedActiveVersionId)
      throw Error('baseline_changed');
    const staged=await provider.uploadVersion({bytes,digest,target,headSha,nonce});
    if(!uuid(staged?.versionId)||staged.versionId===expectedActiveVersionId||
       staged.digest!==digest||staged.target!==target)throw Error('version_receipt_mismatch');
    if(await provider.activeVersion({target})!==expectedActiveVersionId)
      throw Error('baseline_changed_after_upload');
    if(Date.now()>=expiresAt)throw Error('expired_after_staging');
    const activated=await provider.activateVersion({target,versionId:staged.versionId,
      expectedActiveVersionId,digest,nonce});
    if(!uuid(activated?.deploymentId)||activated.versionId!==staged.versionId||
       await provider.activeVersion({target})!==staged.versionId)
      throw Error('activation_unknown');
    receipt={versionId:staged.versionId,deploymentId:activated.deploymentId,
      previousVersionId:expectedActiveVersionId,digest};
  }});
  // No automated retry or rollback on ambiguous remote state. Reconcile independently.
  return result.ok?{...result,receipt}:result;
}

// Real publication uses only the protected owner executable; rehearsal stays local.
export {executeIndependentProduction as executeStagedProduction} from './argos-independent-bridge.mjs';
