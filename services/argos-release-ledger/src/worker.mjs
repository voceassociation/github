import { DurableObject } from "cloudflare:workers";
import { verifyRelease } from "../../../scripts/argos-verify-release.mjs";

export class ArgosReleaseLedger extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.ctx=ctx; this.env=env; }

  async consume(request) {
    if (!this.env.ARGOS_PUBLIC_KEY_PEM || !this.env.ARGOS_EXPECTED_ISSUER) return {ok:false,reason:"authority_not_configured"};
    const {receipt,artifactDigest,subjectSha,environment,action,targetVersionId=null}=request||{};
    if (!["DEPLOY","ROLLBACK"].includes(action) || typeof environment!=="string" || !environment) return {ok:false,reason:"request_invalid"};
    const id=receipt?.payload?.receipt_id;
    if(typeof id!=="string"||!/^[A-Za-z0-9_-]{16,128}$/.test(id))return {ok:false,reason:"receipt_id_invalid"};
    if(receipt.payload.environment!==environment || receipt.payload.artifact_sha256!==artifactDigest || receipt.payload.subject_sha!==subjectSha || receipt.payload.operation!==action || (action==="ROLLBACK"&&receipt.payload.target_version_id!==targetVersionId))return {ok:false,reason:"authorization_binding_mismatch"};
    const verified=verifyRelease({receipt,artifactDigest,expectedSha:subjectSha,expectedOperation:action,expectedTargetVersion:targetVersionId,publicKeyPem:this.env.ARGOS_PUBLIC_KEY_PEM,expectedIssuer:this.env.ARGOS_EXPECTED_ISSUER});
    if(!verified.ok)return verified;
    const expires=Date.parse(receipt.payload.expires_at);
    const now=Date.now();
    if(!Number.isFinite(expires)||expires<=now)return {ok:false,reason:"receipt_not_current"};
    return await this.ctx.storage.transaction(async tx=>{
      const existing=await tx.get("receipt:"+id);
      if(existing)return {ok:false,reason:"receipt_already_consumed",consumedAt:existing.consumedAt};
      const record={receiptId:id,issuer:verified.issuer,subjectSha,artifactDigest,environment,action,targetVersionId,issuedAt:receipt.payload.issued_at,expiresAt:receipt.payload.expires_at,consumedAt:new Date(now).toISOString(),state:"consumed"};
      await tx.put("receipt:"+id,record);
      await tx.put("audit:"+now+":"+id,{event:"authorization_consumed",...record});
      return {ok:true,record};
    });
  }

  async receiptStatus(receiptId) { if(typeof receiptId!=="string"||!/^[A-Za-z0-9_-]{16,128}$/.test(receiptId))return {ok:false,reason:"receipt_id_invalid"}; const record=await this.ctx.storage.get("receipt:"+receiptId); return record?{ok:true,record}:{ok:false,reason:"not_found"}; }
  async fetch() { return new Response("ARGOS ledger has no public HTTP interface",{status:404}); }
}
export default { async fetch() { return new Response("not found",{status:404}); } };
