import {generateKeyPairSync,createHash,sign} from "node:crypto";
import {writeFile} from "node:fs/promises";
const {publicKey,privateKey}=generateKeyPairSync("ed25519");
const pem=publicKey.export({type:"spki",format:"pem"}).toString();
const subjectSha="a".repeat(40);
const artifactDigest=createHash("sha256").update("test-only artifact").digest("hex");
const environment="local-test";
function command(id,action="DEPLOY",targetVersionId=null,overrides={}){
 const payload={schema:"argos-release-verdict/v1",verdict:"PASS",issuer:"isolated-test-issuer",receipt_id:id,subject_sha:subjectSha,artifact_sha256:artifactDigest,environment,operation:action,target_version_id:targetVersionId,issued_at:new Date(Date.now()-60000).toISOString(),expires_at:new Date(Date.now()+3600000).toISOString(),...overrides};
 return {receipt:{payload,signature:sign(null,Buffer.from(JSON.stringify(payload)),privateKey).toString("base64")},subjectSha,artifactDigest,environment,action,targetVersionId};
}
const deploy=command("test-deploy-00000001");
const rollback=command("test-rollback-000001","ROLLBACK","test-version-001");
const forged=command("test-forged-00000001");forged.receipt.signature=Buffer.alloc(64).toString("base64");
const expired=command("test-expired-0000001","DEPLOY",null,{expires_at:new Date(Date.now()-1000).toISOString()});
const invalid=[forged,expired,{...deploy,subjectSha:"b".repeat(40)},{...deploy,artifactDigest:"c".repeat(64)},{...deploy,action:"ROLLBACK",targetVersionId:"test-version-001"}];
await writeFile(process.env.ARGOS_TEST_FIXTURE,JSON.stringify({publicKeyPem:pem,pipelineDeploy:command("pipeline-deploy-00001"),pipelineRollback:command("pipeline-rollback-001","ROLLBACK","test-version-002"),pipelineFailure:command("pipeline-failure-0001"),pipelineLost:command("pipeline-lost-000001"),pipelineRace:command("pipeline-race-000001"),deploy,rollback,lost:command("test-lost-0000000001"),fresh:command("test-fresh-000000001"),invalid}),{mode:0o600});
await writeFile("wrangler.local.generated.json",JSON.stringify({name:"argos-ledger-local",main:"test/local-harness.mjs",compatibility_date:"2026-10-07",compatibility_flags:["nodejs_compat"],workers_dev:false,preview_urls:false,durable_objects:{bindings:[{name:"ARGOS_LEDGER",class_name:"ArgosReleaseLedger"}]},migrations:[{tag:"v1",new_sqlite_classes:["ArgosReleaseLedger"]}],vars:{ARGOS_PUBLIC_KEY_PEM:pem,ARGOS_EXPECTED_ISSUER:"isolated-test-issuer",ARGOS_EXPECTED_ENVIRONMENT:environment}}),{mode:0o600});
