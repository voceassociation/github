import { createHash, verify } from "node:crypto";
import { readFile } from "node:fs/promises";

export function canonicalPayload(payload) {
  return Buffer.from(JSON.stringify(payload));
}

export function verifyRelease({ receipt, artifact, expectedSha, publicKeyPem, expectedIssuer, now = Date.now() }) {
  const fail = (reason) => ({ ok: false, reason });
  if (!receipt || typeof receipt !== "object" || !receipt.payload || typeof receipt.signature !== "string") return fail("receipt_missing_or_malformed");
  if (!publicKeyPem || !expectedIssuer) return fail("independent_authority_not_configured");
  const p = receipt.payload;
  if (p.schema !== "argos-release-verdict/v1" || p.verdict !== "PASS") return fail("verdict_not_pass");
  if (p.issuer !== expectedIssuer) return fail("issuer_mismatch");
  if (p.subject_sha !== expectedSha) return fail("commit_sha_mismatch");
  if (!/^[a-f0-9]{64}$/.test(p.artifact_sha256 || "")) return fail("artifact_digest_missing");
  if (!Number.isFinite(Date.parse(p.issued_at)) || !Number.isFinite(Date.parse(p.expires_at))) return fail("invalid_receipt_time");
  if (Date.parse(p.issued_at) > now || Date.parse(p.expires_at) <= now) return fail("receipt_not_current");
  let signature;
  try { signature = Buffer.from(receipt.signature, "base64"); } catch { return fail("signature_encoding_invalid"); }
  try {
    if (!verify(null, canonicalPayload(p), publicKeyPem, signature)) return fail("signature_invalid");
  } catch { return fail("signature_invalid"); }
  const digest = createHash("sha256").update(artifact).digest("hex");
  if (digest !== p.artifact_sha256) return fail("artifact_digest_mismatch");
  return { ok: true, issuer: p.issuer, subject_sha: p.subject_sha, artifact_sha256: digest };
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const [receiptPath, artifactPath, expectedSha] = process.argv.slice(2);
  if (!receiptPath || !artifactPath || !expectedSha) {
    console.error("usage: node scripts/argos-verify-release.mjs RECEIPT.json ARTIFACT EXPECTED_SHA");
    process.exit(2);
  }
  const result = verifyRelease({
    receipt: JSON.parse(await readFile(receiptPath, "utf8")),
    artifact: await readFile(artifactPath),
    expectedSha,
    publicKeyPem: process.env.ARGOS_PUBLIC_KEY_PEM,
    expectedIssuer: process.env.ARGOS_EXPECTED_ISSUER,
  });
  console.log(JSON.stringify(result));
  if (!result.ok) process.exit(1);
}
