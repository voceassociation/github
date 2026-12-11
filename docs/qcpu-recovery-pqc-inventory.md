# QCPU recovery and post-quantum inventory — engineering evidence

The read-only Quafu recovery workflow runs on main. Its verified scope is one Bell circuit on Shenglian. Deployment across the regional agent configurations requires separate evidence.

## Existing job recovery

The manual `VOCE Quafu reconcile existing job` workflow accepts only the original successful main-branch Bell submission run ID. `voce_quafu_receipt.recover` validates its repository, workflow, attempt, successful step and bounded receipt; a caller cannot select an arbitrary provider job or backend. The workflow has read-only repository and Actions permissions and runs only on main in the existing `quantum-access` environment.

The reconciliation path reads `job.status()`. Queued and Running remain pending. PartiallyFinished, Failed and Cancelled end collection for this single-circuit workflow. The provider status is preserved. See the [Quafu SDK status definitions](https://quafu.com.cn/en/docs/sdk/results). Only Finished calls the existing `collect` validator, which checks device, requested/returned shots and two-bit counts. It returns a canonical SHA-256 digest of the validated measurement object for comparing repeat reads. Repeating the run reads the same original job ID; it does not call `submit`, `cancel`, or any provider mutation. A provider timeout or malformed result fails closed with only an exception class in logs. For a pending job, the optional queue count describes the device. Its absence does not prevent status reporting.

Acceptance evidence: offline fakes assert repeated queued reads, validated finished counts and stable digest, partial/terminal behavior, malformed results, unknown status and redacted errors. A successful offline test does not prove remote result availability, QPU advantage, biomedical validity, automatic failover, or runtime deployment. On 11 December 2026, the [hardware submission and collection](https://github.com/voceassociation/github/actions/runs/48858503290) returned 1,024 measurements on Shenglian. A [separate read of the original job](https://github.com/voceassociation/github/actions/runs/48858725256) returned the same counts and recorded the measurement digest.

## Cryptographic inventory boundary

`python scripts/voce_crypto_inventory.py` scans only Git-tracked candidate deployable code/config files under `scripts/`, `integrations/`, `.github/workflows/` and a few root manifests. It reports categories and paths without snippets or values. Terms in documentation, courses and generated pages are excluded. Findings are review candidates, not proof of a negotiated algorithm. Tests verify scope, path escape/symlink/size guards and absence of a synthetic secret from output.

| Surface | Current evidence | Remaining verification |
|---|---|---|
| GitHub Actions secrets for Quafu | Workflow references `QUAFU_API_KEY`; no value is read by this inventory | Secret storage, rotation and access policy with authorised operator |
| Provider API and public site TLS | Not determined by source-name scan | Server/client negotiation, certificates, termination and providers |
| Agent token/signature/key use | Candidate source paths only when emitted by scan | Runtime dependency and algorithm owner review |
| ML-KEM, ML-DSA, SLH-DSA | NIST standards are references; this change implements none | Deployment inventory, interoperability, performance and threat model |

NIST [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) specifies ML-KEM key encapsulation; [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) specifies ML-DSA signatures; [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) specifies SLH-DSA signatures. Their publication does not establish that VOCE uses them. Follow the [NIST transition inventory guidance](https://csrc.nist.gov/projects/post-quantum-cryptography/publications) to prioritise vulnerable public-key uses after identifying actual endpoints and data lifetimes. Avoid describing QCPU compute and post-quantum cryptography as the same capability.

ARGOS review gate for this slice: verify no provider submission call in the reconciliation path, receipt provenance, status transitions, validated measurement fields and redacted errors before any main-branch dispatch. Runtime operations need separate evidence from this code review.
