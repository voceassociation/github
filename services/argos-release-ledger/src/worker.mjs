import { DurableObject } from "cloudflare:workers";
import { verifyRelease } from "../../../scripts/argos-verify-release.mjs";

const validId = id => typeof id === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(id);
export class ArgosReleaseLedger extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.env = env;
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS receipts (id TEXT PRIMARY KEY, record TEXT NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS audit (id TEXT PRIMARY KEY, event TEXT NOT NULL)");
  }
  async consume(request) {
    if (!this.env.ARGOS_PUBLIC_KEY_PEM || !this.env.ARGOS_EXPECTED_ISSUER || !this.env.ARGOS_EXPECTED_ENVIRONMENT) return {ok:false,reason:"authority_not_configured"};
    if(this.env.ARGOS_EXPECTED_ENVIRONMENT!=="local-test")return {ok:false,reason:"argos_hold_production"};
    const {receipt,artifactDigest,subjectSha,environment,action,targetVersionId=null}=request||{};
    if (!["DEPLOY","ROLLBACK"].includes(action) || environment!==this.env.ARGOS_EXPECTED_ENVIRONMENT || !/^[a-f0-9]{40}$/.test(subjectSha||"") || !/^[a-f0-9]{64}$/.test(artifactDigest||"")) return {ok:false,reason:"request_invalid"};
    const p=receipt?.payload;
    const id=p?.receipt_id;
    if(!validId(id))return {ok:false,reason:"receipt_id_invalid"};
    if(p.environment!==environment || p.artifact_sha256!==artifactDigest || p.subject_sha!==subjectSha || p.operation!==action || p.target_version_id!==targetVersionId)return {ok:false,reason:"authorization_binding_mismatch"};
    const verified=verifyRelease({receipt,artifactDigest,expectedSha:subjectSha,expectedOperation:action,expectedTargetVersion:targetVersionId,publicKeyPem:this.env.ARGOS_PUBLIC_KEY_PEM,expectedIssuer:this.env.ARGOS_EXPECTED_ISSUER});
    if(!verified.ok)return verified;
    return this.ctx.storage.transactionSync(()=>{
      const now=Date.now();
      if(Date.parse(p.expires_at)<=now)return {ok:false,reason:"receipt_not_current"};
      const existing=this.sql.exec("SELECT record FROM receipts WHERE id=?",id).toArray()[0];
      if(existing)return {ok:false,reason:"receipt_already_consumed"};
      const record={receiptId:id,issuer:p.issuer,subjectSha,artifactDigest,environment,action,targetVersionId,issuedAt:p.issued_at,expiresAt:p.expires_at,consumedAt:new Date(now).toISOString(),state:"consumed"};
      this.sql.exec("INSERT INTO receipts VALUES (?,?)",id,JSON.stringify(record));
      this.sql.exec("INSERT INTO audit VALUES (?,?)",id,JSON.stringify({event:"authorization_consumed",...record}));
      return {ok:true,record};
    });
  }
  async receiptStatus(id) {
    if(!validId(id))return {ok:false,reason:"receipt_id_invalid"};
    const row=this.sql.exec("SELECT record FROM receipts WHERE id=?",id).toArray()[0];
    return row ? {ok:true,record:JSON.parse(row.record)} : {ok:false,reason:"not_found"};
  }
  async fetch(){return new Response("not found",{status:404});}
}
export default {async fetch(){return new Response("not found",{status:404});}};
