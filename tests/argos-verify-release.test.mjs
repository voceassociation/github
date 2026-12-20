import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { verifyRelease, canonicalPayload } from "../scripts/argos-verify-release.mjs";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const pem = publicKey.export({ type: "spki", format: "pem" }).toString();
const expectedSha = "a".repeat(40);
const artifact = Buffer.from("test-only release artifact");
const digest = (await import("node:crypto")).createHash("sha256").update(artifact).digest("hex");
const payload = { schema:"argos-release-verdict/v1", verdict:"PASS", issuer:"test-independent-issuer", subject_sha:expectedSha, artifact_sha256:digest, issued_at:"2026-01-01T00:00:00.000Z", expires_at:"2099-01-01T00:00:00.000Z" };
const makeReceipt = (p = payload) => ({ payload:p, signature:sign(null, canonicalPayload(p), privateKey).toString("base64") });
const opts = (overrides={}) => ({ receipt:makeReceipt(), artifact, expectedSha, publicKeyPem:pem, expectedIssuer:"test-independent-issuer", now:Date.parse("2027-01-01T00:00:00Z"), ...overrides });

test("accepts valid test-only Ed25519 receipt bound to SHA and artifact", () => assert.equal(verifyRelease(opts()).ok, true));
test("rejects absent receipt", () => assert.equal(verifyRelease(opts({receipt:null})).reason, "receipt_missing_or_malformed"));
test("rejects missing independent authority configuration", () => assert.equal(verifyRelease(opts({publicKeyPem:""})).reason, "independent_authority_not_configured"));
test("rejects non-PASS verdict", () => assert.equal(verifyRelease(opts({receipt:makeReceipt({...payload,verdict:"HOLD"})})).reason, "verdict_not_pass"));
test("rejects wrong commit SHA", () => assert.equal(verifyRelease(opts({expectedSha:"b".repeat(40)})).reason, "commit_sha_mismatch"));
test("rejects wrong artifact bytes", () => assert.equal(verifyRelease(opts({artifact:Buffer.from("tampered")})).reason, "artifact_digest_mismatch"));
test("rejects forged signature", () => assert.equal(verifyRelease(opts({receipt:{payload,signature:Buffer.alloc(64).toString("base64")}})).reason, "signature_invalid"));
test("rejects issuer mismatch", () => assert.equal(verifyRelease(opts({expectedIssuer:"other"})).reason, "issuer_mismatch"));
test("rejects expired receipt", () => assert.equal(verifyRelease(opts({now:Date.parse("2100-01-01T00:00:00Z")})).reason, "receipt_not_current"));
