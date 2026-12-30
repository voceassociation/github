import {createHash} from "node:crypto";
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const hex=(v,n)=>typeof v==="string"&&v.length===n&&/^[0-9a-f]+$/.test(v);
// Candidate interoperability harness only. An independent publisher must own the
// final implementation, pinned authority connection and sole Workers credential.
export async function executeIndependentCandidate({release,artifact,consume,publish}){
  const deny=reason=>({ok:false,reason});
  if(release?.environment!=="local-test")return deny("argos_hold_production");
  if(release.action!=="DEPLOY"||release.targetVersionId!==null)return deny("independent_rollback_policy_missing");
  if(!Buffer.isBuffer(artifact)||!artifact.length||typeof consume!=="function"||typeof publish!=="function")return deny("input_missing");
  // local-test is the execution guard; signed fixtures exercise the production wire schema.
  // Ephemeral test identities only. The production dispatcher remains disabled.
  const wireEnvironment="production";
  const bytes=Buffer.from(artifact), digest=hash(bytes);
  const {verdict,trust,pr,headSha,baseSha,mergeSha,target}=release;
  if(!Number.isSafeInteger(pr)||!hex(headSha,40)||!hex(baseSha,40)||!hex(mergeSha,40)||target!=="github")return deny("invalid_release");
  let v,t;
  try{
    if(typeof verdict?.payload!=="string"||typeof trust?.payload!=="string")return deny("missing_dual_envelope");
    v=JSON.parse(verdict.payload);t=JSON.parse(trust.payload);
    if(JSON.stringify(v)!==verdict.payload||JSON.stringify(t)!==trust.payload)return deny("ambiguous_envelope");
    for(const p of [v,t]){
      if(p.pr!==pr||p.headSha!==headSha||p.baseSha!==baseSha||p.mergeSha!==mergeSha||p.target!==target||
         p.artifact!==digest||p.action!==release.action||p.environment!==wireEnvironment||p.targetVersionId!==null)
        return deny("signed_binding_mismatch");
    }
    if(t.releaseDigest!==hash(verdict.payload)||v.verdict!=="PASS"||!hex(v.nonce,32)&&!hex(v.nonce,64))
      return deny("signed_binding_mismatch");
  }catch{return deny("invalid_envelope");}
  // The pinned independent authority verifies BOTH signatures, freshness, revocation
  // and atomic nonce use; advisory queue receipts or truthy objects never qualify.
  let allowed;
  try{allowed=await consume({operation:"consume",pr,headSha,baseSha,mergeSha,target,artifact:digest,environment:wireEnvironment,action:release.action,targetVersionId:release.targetVersionId,verdict,trust});}
  catch{return deny("consume_unknown_reconcile");}
  if(allowed!==true)return deny("independent_authority_denied");
  if(Date.parse(v.expiresAt)<=Date.now()||t.until<=Date.now())return deny("expired_after_consume");
  try{await publish({bytes,digest,pr,headSha,baseSha,mergeSha,target,nonce:v.nonce});}
  catch{return deny("publisher_unknown_reconcile");}
  return {ok:true,digest,nonce:v.nonce};
}

// Production entry does not accept injected ledger/publisher callbacks.
export {executeOwnerProduction as executeIndependentProduction} from './argos-owner-production.mjs';
