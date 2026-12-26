import {createHash} from "node:crypto";
import {verifyRelease} from "./argos-verify-release.mjs";

// Candidate-side integration ONLY. Real publishing belongs to an independent
// publisher with exclusive credentials and the approved dual-signature contract.
export async function executeProtectedRelease({command,artifact,authority,ledger,publisher}) {
  const deny=reason=>({ok:false,reason});
  if(command?.environment!=="local-test" || authority?.environment!=="local-test")
    return deny("argos_hold_production");
  if(!Buffer.isBuffer(artifact)||!artifact.length||!ledger||!publisher)
    return deny("release_input_missing");
  const bytes=Buffer.from(artifact);
  const {receipt,subjectSha,environment,action,targetVersionId=null}=command;
  if(!/^[a-f0-9]{40}$/.test(subjectSha||"")||!["DEPLOY","ROLLBACK"].includes(action)||
     (action==="DEPLOY"&&targetVersionId!==null)||(action==="ROLLBACK"&&(!targetVersionId||typeof targetVersionId!=="string")))
    return deny("release_input_invalid");
  const effect=action==="DEPLOY"?publisher.deploy:publisher.rollback;
  if(typeof effect!=="function")return deny("operation_unavailable");
  const artifactDigest=createHash("sha256").update(bytes).digest("hex");
  if(command.artifactDigest!==artifactDigest||receipt?.payload?.environment!==environment)
    return deny("artifact_or_environment_mismatch");
  const verified=verifyRelease({receipt,artifact:bytes,expectedSha:subjectSha,expectedOperation:action,
    expectedTargetVersion:targetVersionId,publicKeyPem:authority.publicKeyPem,expectedIssuer:authority.issuer});
  if(!verified.ok)return verified;
  let answer;
  try{answer=await ledger.consume({receipt,subjectSha,environment,action,targetVersionId,artifactDigest});}
  catch{return deny("ledger_unavailable_reconcile");}
  if(answer?.ok!==true)return deny(answer?.reason||"ledger_denied");
  const r=answer.record;
  if(!r||r.state!=="consumed"||r.receiptId!==receipt.payload.receipt_id||
     r.issuer!==authority.issuer||r.subjectSha!==subjectSha||r.artifactDigest!==artifactDigest||
     r.environment!==environment||r.action!==action||r.targetVersionId!==targetVersionId||
     r.expiresAt!==receipt.payload.expires_at||Date.parse(r.expiresAt)<=Date.now())
    return deny("ledger_response_invalid_reconcile");
  // Consumption precedes the effect. Never retry automatically, even if the effect
  // fails or its outcome is unknown. Recovery needs reconciliation and a new receipt.
  try{await effect.call(publisher,{artifact:bytes,subjectSha,artifactDigest,targetVersionId,receiptId:r.receiptId});}
  catch{return deny("publisher_failed_reconcile");}
  return {ok:true,action,receiptId:r.receiptId};
}

// Never map a local v1 receipt into the independent dual-signature contract.
export {executeStagedProduction as executeProtectedProduction} from './argos-staged-publisher.mjs';
