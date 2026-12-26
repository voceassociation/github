import { createHash, verify } from "node:crypto";
import { readFile } from "node:fs/promises";

export function canonicalPayload(payload) { return Buffer.from(JSON.stringify(payload)); }

export function verifyRelease({ receipt, artifact, expectedSha, expectedOperation, expectedTargetVersion = null, artifactDigest = null, publicKeyPem, expectedIssuer, now = Date.now() }) {
  const fail = (reason) => ({ ok: false, reason });
  if (!receipt || typeof receipt !== "object" || !receipt.payload || typeof receipt.signature !== "string") return fail("receipt_missing_or_malformed");
  if (!publicKeyPem || !expectedIssuer) return fail("independent_authority_not_configured");
  const p = receipt.payload;
  if (p.schema !== "argos-release-verdict/v1" || p.verdict !== "PASS") return fail("verdict_not_pass");
  if (!["DEPLOY", "ROLLBACK"].includes(p.operation) || p.operation !== expectedOperation) return fail("operation_mismatch");
  if (typeof p.receipt_id !== "string" || !/^[A-Za-z0-9_-]{16,128}$/.test(p.receipt_id)) return fail("receipt_id_invalid");
  if (p.issuer !== expectedIssuer) return fail("issuer_mismatch");
  if (p.subject_sha !== expectedSha) return fail("commit_sha_mismatch");
  if (!/^[a-f0-9]{64}$/.test(p.artifact_sha256 || "")) return fail("artifact_digest_missing");
  if (p.operation === "ROLLBACK") {
    if (typeof expectedTargetVersion !== "string" || !expectedTargetVersion || p.target_version_id !== expectedTargetVersion) return fail("rollback_target_mismatch");
  } else if (p.target_version_id !== null) return fail("unexpected_target_version");
  if (!Number.isFinite(Date.parse(p.issued_at)) || !Number.isFinite(Date.parse(p.expires_at))) return fail("invalid_receipt_time");
  if (Date.parse(p.issued_at) > now || Date.parse(p.expires_at) <= now) return fail("receipt_not_current");
  let signature;
  try { signature = Buffer.from(receipt.signature, "base64"); } catch { return fail("signature_encoding_invalid"); }
  try { if (!verify(null, canonicalPayload(p), publicKeyPem, signature)) return fail("signature_invalid"); }
  catch { return fail("signature_invalid"); }
  const digest = artifactDigest ?? createHash("sha256").update(artifact).digest("hex");
  if (digest !== p.artifact_sha256) return fail("artifact_digest_mismatch");
  return { ok: true, operation:p.operation, issuer:p.issuer, subject_sha:p.subject_sha, artifact_sha256:digest, target_version_id:p.target_version_id };
}

export function verifyReceiptSet(items, consumed = new Set()) {
  const seen = new Set(consumed);
  for (const item of items) {
    const id = item?.receipt?.payload?.receipt_id;
    if (typeof id !== "string" || seen.has(id)) return { ok:false, reason:"receipt_replay" };
    const result = verifyRelease(item);
    if (!result.ok) return result;
    seen.add(id);
  }
  return { ok:true, consumed:[...seen] };
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const [receiptPath, artifactPath, expectedSha, expectedOperation, expectedTargetVersion = ""] = process.argv.slice(2);
  if (!receiptPath || !artifactPath || !expectedSha || !expectedOperation) { console.error("usage: node scripts/argos-verify-release.mjs RECEIPT ARTIFACT EXPECTED_SHA DEPLOY|ROLLBACK [TARGET_VERSION]"); process.exit(2); }
  const result = verifyRelease({ receipt:JSON.parse(await readFile(receiptPath,"utf8")), artifact:await readFile(artifactPath), expectedSha, expectedOperation, expectedTargetVersion:expectedTargetVersion || null, publicKeyPem:process.env.ARGOS_PUBLIC_KEY_PEM, expectedIssuer:process.env.ARGOS_EXPECTED_ISSUER });
  console.log(JSON.stringify(result));
  if (!result.ok) process.exit(1);
}
