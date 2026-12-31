# Protected provider: source-review candidate, HOLD remains

The old local-test APIs remain isolated. A separate owner-only executable is now
available for source review; CI and shared executors cannot invoke its effects.
No keys, tokens, policies or release approvals are included. No production action
has been tested or authorized.

## Proposed contract — independent approval required

The frozen wire payload v2 is a canonical UTF-8 JSON document with explicit
release identity, reviewed Worker metadata, sorted module and asset records.
Each record contains the full SHA-256 and canonical Base64 of the actual bytes.
The final signed digest covers the entire document. Nothing is extracted as a
tar path or rebuilt by the publisher. The offline freezer rejects extras in the
curated staging directories. Independently verify the curated assets correspond
to the exact complete publish inventory, the actual Git merge, and two isolated
builds. No historic v1 archive or partial digest is interchangeable with v2.

The independent attestor must approve and sign the separate publisher policy
document (schema argos-publisher-policy-v1). It binds exact release identity,
artifact/metadata digests, audited publisher and queue accounts, active baseline
deployment and version, registry SHA, public-key fingerprint set, zero-additional-
cost audit and expiry. Existing verdict and trust signatures remain mandatory.
A separate owner final-OK Ed25519 signature binds the policy, both independent
release envelopes and nonce. The owner public identity must be independently
authenticated; do not create or export any private key in the shared workspace.
These are proposed additional bindings, not an existing ARGOS authorization.

The protected host must install independently authenticated trust pins and
policy material under its exclusive custody. The code currently requires
macOS, private 0700 directories, single-link 0600 files and the enrolled
request PEM in its prior custody directory. If that PEM is encrypted or in a
different store, review a compatible local signing adapter; do not move it
or weaken custody. Provision only through the existing owner process. No example
credentials are provided. Never store publisher or queue tokens in GitHub CI.

## Provider behavior

The API uses the existing target only, registers an explicit asset manifest,
uploads requested buckets, creates a new inactive version, and activates only
after authenticated consume and signed owner approval. Version and deployment
IDs and exact artifact digest are durably journaled. The request/receipt and ACK
journal remains the independently reviewed transport implementation.
No script PUT, routes/settings API, fallback, automatic retry or rollback.
A permanent nonce attempt marker prevents restart retry. Remote ambiguity,
unexpected pre/post baseline, expired signatures, an unsupported asset session,
or any unsupported configuration stops the attempt for independent reconciliation.
No permission broadening to make an asset-session succeed.

The baseline check is not an atomic Cloudflare compare-and-swap. Exclusive
publisher credentials and audited exceptional administration remain mandatory;
the source code alone cannot prove that condition. Cloudflare returns version
identity, not a cryptographic attestation of the complete uploaded artifact.
The evidence is exact local bytes sent, strict provider responses, and version
and deployment correlation; independent live capability and scope verification
are still necessary. The payload format currently rejects unsupported file paths,
binding types and oversized records; verify the final curated asset inventory
fits these bounds or return for review rather than relax validation.

## Integration

Do not move branches until approved. Existing GitHub workflows remain HOLD.
Integrate reviewed #174, then #173, then rebase #171. Update independent policy
and merge provenance to exact new SHA. The current registry has historical
head/base pins and cannot authorize the future candidate until independently
updated. The frozen v2 packing step is not yet connected to the real final build
workflow because the final tree and explicit curated inventory do not exist.
No production verdict or PASS is claimed. No live probe or publish is required
for this source inspection. The new tests use only inert fixture bytes and
negative authorization checks; no release signing or simulated production PASS.

## Wrangler compatibility and pre-consumption evidence (24 Dec review)

The dedup hash now follows Wrangler 4.145.0 exactly: BLAKE3 over the
UTF-8 base64 representation plus the filename extension (excluding dot),
first 32 hex characters. Full SHA-256 still binds every file and the entire
wire document. The upstream MIT-licensed implementation and reference vectors
are vendored at noble-hashes commit 32f700f38ec49d7e6b2ab687904d6b2d7d60d80a;
source bytes are unchanged, no install or floating dependency. Its local
package.json only resolves the upstream self-import. Node 24.24.0 is pinned
for this CI source candidate. Wrangler comparison: workers-sdk commit
89061a40fb20157acf6c947034a74ece357992f0, deploy-helpers hash.ts and
create-worker-upload-form.ts; workers-shared utils/helpers.ts. The reserved
asset files are not uploaded as ordinary root public assets. _headers and
_redirects are preserved as signed metadata fields when present. Text MIME
values require the Wrangler UTF-8 charset convention; application/null is
used for unknown types. The exact MIME inventory must still be compared with
the locked Wrangler build's actual inventory; syntax is not parity proof.

The proposed independent policy now requires signed preflight evidence:
manifest and MIME digests, exact header/redirect digests, current settings,
script settings and schedules digests, separate settings/quotas/timing
evidence digests, audit time, maximum upload buckets/bytes and worst-case
time. The executable checks the currently active and most recently uploaded
versions before consume, then again when staging and activating. It checks
private settings digests before consume, before activation and after activation;
only informational version annotations and binding order are normalized.
No routes, crons, settings, or binding administration API is written. Route
parity remains separate read-only independent evidence, not a code claim.

Conservative free limits: maximum 20,000 assets, individual 25 MiB, maximum
3 MiB uncompressed modules plus metadata, bounded bucket transfer, no plan
changes. These are local rejection bounds, not proof of actual quota or
zero marginal cost. Billing and live usage must be independently reviewed.
A signed, conservative time budget must fit the remaining trust window
including 120s maximum consumption, 14 post-consume read calls with 5s
timeouts, 3 write calls plus each bucket with 15s timeouts, and margin. The
window is rechecked after read-only preflight. Any missing evidence, stale
baseline, changed settings, unexpected bucket count, exceeded time or error
keeps HOLD or requires reconciliation if consumption already occurred.
This is a source-level envelope only, not a demonstrated live duration.
No production signature or permission widening.


## PR 171 commissioning binding remediation — 26 Dec 2026 (review candidate only)

The consolidated Qwen, Z.ai/GLM, IBM Granite, Kimi and Mistral advisory receipts in [coordination issue #61](https://github.com/voceassociation/github/issues/61) recommended exact independently scoped release authorization, digest binding, separation of roles, revocation/fail-closed behavior and reproducible evidence. Their observations do not substitute for the independent custody, real runtime evidence or approval. This corrective candidate addresses a source-confirmed gap: the publisher's expected queue-account fingerprint was computed from the very policy account it needed to check. It now compares the actual account identifier to the independent ledger's fixed transport pin and the existing publisher-scope preflight pin; the offline custodian fingerprint is independently fixed, not chosen by the release material. The exact actual PR 171 merge and byte-verified frozen wire digest are also pinned. The registered ledger commit in the independently signed trust statement still must match the attestor's signed publisher policy; do not freeze a pre-verdict ledger commit as the future verdict commit.

A separate no-credentials PR test now runs for relevant publisher changes rather than depending on historic PR #173. These checks cannot produce signatures, mint a PASS, activate queues or publish. The existing production workflow remains HOLD; do not merge this branch into main or rebuild the already frozen wire as part of the current operation. Have the independently controlled publisher review and install the corrected publisher executable from its exact reviewed source **outside** the frozen website artifact before any live use. Any change to the fixed release, account or key pins requires independent policy review. A real separately controlled ARGOS Worker, signed trust/owner materials, quota and live negative-test evidence and exclusive publisher still must be commissioned. ISO/SOC 2 readiness statements are evidence mapping only.


### Direct Kimi source counter-review and resolution

Kimi's new free-interface advisory actually inspected the initial PR #198 head bbdfb3e and independent ledger, corroborated the authority account and offline SPKI pins and PR #171 head/base/merge. It identified the residual tautological request/receipt queue checks. The corrected owner-only executable requires a new protected canonical `routing-pins.json` installed via the same independently authenticated out-of-band custody process as the existing trust pins. Its exact schema is `{schema:"argos-routing-pins-v1",authorityAccountSha256:<existing fixed independent account pin>,requestQ:<independently verified existing request queue ID>,receiptQ:<independently verified existing receipt queue ID>}`. This is a local private 0600 file under the existing owner-only 0700 release directory. Do not derive it from the incoming signed policy, expose it, invent IDs, add queues or copy values into GitHub. Independent administrator verifies the actual existing queue pair and credential scope in the separate ARGOS account before provisioning. Policy route identifiers must match these pre-enrolled references exactly; the existing policy and owner signatures still bind both queue IDs. Missing/changed/swapped/duplicate routes deny before any provider call; fixtures use synthetic IDs only. This is a candidate implementation, not evidence of successful enrollment.

Kimi's hypotheses about ledger and metadata bindings were checked locally against the existing source: `t.ledger===p.ledgerSha` is already mandatory in `authenticateProduction`, and `parseFrozenPayload` recomputes the metadata SHA-256 and full frozen wire digest. No relaxation. The actual queue IDs and signatures are unavailable to the development agent; the publisher remains HOLD. The independent reviewer must review the amended head (the first Kimi review predates this correction). 
