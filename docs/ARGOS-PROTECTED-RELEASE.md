# ARGOS Protected Production Release

This workflow is draft infrastructure. It does not authorize a release until the independent identity, public key, issuer, protected GitHub environment, and narrowly scoped Cloudflare credentials are configured and independently tested. ARGOS HOLD remains in force meanwhile.

## Receipt contract

The workflow expects a JSON object:
`{"payload":{...},"signature":"BASE64_ED25519_SIGNATURE"}`.
The detached signature covers the UTF-8 bytes of `JSON.stringify(payload)`. Payload fields are: schema `argos-release-verdict/v1`, verdict `PASS`, issuer, exact 40-character subject_sha, artifact_sha256 (lowercase SHA-256), issued_at, and expires_at. Any missing, invalid, expired, wrong-issuer, wrong-SHA, modified artifact, or invalid-signature receipt is rejected.

## Activation prerequisites

1. Identify and document the independent GitHub account and the actual independent registry repository; do not infer a repository name.
2. Have that identity own the signing key and publish a receipt for the exact main SHA and exact candidate artifact digest. Keep the private key outside this repository and all GitHub Actions logs.
3. Configure repository variable `ARGOS_PUBLIC_KEY_PEM` with the verifier public key and `ARGOS_EXPECTED_ISSUER` with the independently confirmed issuer identifier.
4. Configure GitHub environment `argos-production` with required independent reviewer(s), deployment branch restriction to `main`, and wait timer if desired. The independent identity must not be able to alter the candidate workflow or bypass branch rules.
5. Configure a Cloudflare API token restricted to Worker Scripts Edit for the one account and Worker needed, plus `CLOUDFLARE_ACCOUNT_ID`. No token belongs in source.
6. Confirm that the workflow run producing the artifact is trusted and that its artifact is a single archive. Add a separate release packaging workflow before enabling this pipeline.
7. Exercise the verifier negative and positive tests, review OIDC claims and Cloudflare token scope, test a non-production Worker, smoke test, and rollback. Preserve the existing HOLD until independent review approves this PR and those prerequisites are proved.
8. Only then run the workflow manually for the exact candidate. Keep the environment approval step; verify worker version, public page, CSP response headers, badge rendering, MCP, Compute, Quantum, PQC and federation health.

## Rollback

The `rollback` job invokes Wrangler rollback against the previous Worker version and requires the same protected `argos-production` environment. Confirm the target version and public smoke check after rollback. Do not use rollback to bypass a rejected receipt.

## Current limits

This PR does not define an independent issuer, public key, registry location, or reviewer. It does not alter Cloudflare dashboard configuration, GitHub branch protections, or ARGOS HOLD. No production deployment occurs from this draft.
