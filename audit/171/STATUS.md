# ARGOS release review for PR 171
2026-12-19 UTC | BLOCKED | evidence only, no signing authority

Candidate [bed95c08d23cc5549e6fabdb8fb23bb70ed802a1](https://github.com/voceassociation/github/commit/bed95c08d23cc5549e6fabdb8fb23bb70ed802a1), base d7a5be47cb9424c27e443e773205d1ead2e52e3c.
[Review 6425406128](https://github.com/voceassociation/github/pull/171#pullrequestreview-6425406128) by Romaineuillet is APPROVED on this exact head. [Check snapshot](https://api.github.com/repos/voceassociation/github/commits/bed95c08d23cc5549e6fabdb8fb23bb70ed802a1/check-runs?per_page=100) 36 success, 8 skipped. Skipped deployment and authenticated smoke are not evidence. Separate audit jobs below are not candidate checks.
The candidate tree does not ship the ARGOS verifier. The release inventory in the candidate references a historical SHA. This external record avoids changing the approved code.

## Trust and control boundaries

[Ledger snapshot](https://github.com/Romaineuillet/voce-argos-ledger/tree/de5ea7e0ce7a794be95f266d84826648c3c03a93) contains no verdicts/171/bed95c08d23cc5549e6fabdb8fb23bb70ed802a1.json. Public Ed25519 SPKI at argos-public.pem/argos-public.pem verified against the code pin, DER SHA256 819deea2db70ddf58efa9e15b07b746299f2b1916c7c906dd4be6583800b783c. The policy still reports no published key. Online key publication alone cannot demonstrate custodian control. No independently verified live revocation state or protected nonce store.
[Verifier](https://github.com/voceassociation/github/blob/65582ca3362ac35c84868002ffa06828fec53a16/integrations/federation/argos-release-gate.mjs) is PR 152 only, scope durable-rotation-release. Its test helper accepted the same signed fixture twice and correctly rejected PR 171. No live signature was used. Never reuse that scope to approve 171.
At observation time the ledger main reported protected. [Application main](https://api.github.com/repos/voceassociation/github/branches/main) reported protected=false and no required checks. Rulesets returned []. The federation publish job in this PR checks dispatch and cost, not ARGOS. It does not deploy the public Worker. No evidence of a mandatory public Worker gate.

## Reproduction

Run bash audit/171/reproduce.sh SOURCE_GIT LEDGER_GIT from this audit tree with both histories, Node 24, Python 3 and cryptography 50.0.0. The script deliberately exits nonzero. Local tests on exported files: PR 152 originals 11/11, proposed runner contract 13/13, separate synthetic Ed25519 and SQLite tests 7/7 (one acceptance for 16 concurrent attempts); 39 malformed MCP inputs, protocol checks, 12 vocabulary cases, 160 invalid authentication requests (20 forbidden, 140 throttled, recovery passed). Runner contract is a proposed patch only. It requires an independently provisioned atomic consume service and preserves the PR 152 restriction. No rollout.
[Transport](https://github.com/voceassociation/github/actions/runs/50519524312/job/155881522643) on pre-existing /mcp, one runner, 10 requests per mode: median first-byte time 75.63 ms fresh, 39.15 ms reuse mode. No regional or post-release inference.

[Pinned reproduction](https://github.com/voceassociation/github/actions/runs/50522427614/job/155890533684) passed with 19 forbidden and 141 throttled responses on the hosted runner, ending in the expected BLOCKED decision. This negative test is outside main branch protection.

## Advisory model reviews

IBM Granite 3.3 2B [job](https://github.com/voceassociation/github/actions/runs/50522055157/job/155889386022), Qwen3 8B [job](https://github.com/voceassociation/github/actions/runs/50522055157/job/155889385801) and Kimi VL A3B Instruct [retry](https://github.com/voceassociation/github/actions/runs/50522385850/job/155890403327) reviewed the same PR 152 verifier excerpt. File SHA256 ccb09d3b3f52e4b7e247926a53eedf2d16644765f6aa057b5341d6af27bf85d0. Each identified PR 152, revocationChecked=true input, no atomic nonce consumption and no live key revocation lookup in this file. Runner checks verify the two literal references only. Kimi initially failed on the CPU backend and completed with b9000.
[Separate PR 171 deployment excerpt review](https://github.com/voceassociation/github/actions/runs/50522027698) did not pass as a group. Qwen cited the command correctly. Granite omitted --no-install and Kimi had a runtime failure. No model is a signing custodian.

## Unresolved

The independent custodian must provision the appropriate release policy and protected current revocation state for this application. A protected runner must independently verify release artifacts and atomically check revocations and record nonce consumption at promotion. Require the trusted check for main, restrict bypass and direct production deployment, and verify rollback. Re-evaluate any changed head/base and require a fresh scoped signed verdict. No production action or post-release measurements.

## Follow-up, 2026-12-19 18:22 UTC — BLOCKED

Unchanged PR head, base and ledger snapshot. Review 6425406128 covers the PR head only. No signature for 171. No required checks reported on application main. Audit branch changes are separate and not approved for promotion.

[Hosted negative replay](https://github.com/voceassociation/github/actions/runs/50522901198/job/155891997695) on 62a9ff0ac2998cd2aa2d3cf72c620a3154aeb673 passed, ending with the expected denial. In addition to the original suites the proposed adapter in consumer.mjs was tested with the patched PR 152 gate and a temporary test pin. Missing database, missing trust, inactive key, stale state and revoked nonce were denied. One of 16 same-nonce attempts succeeded and the next connection rejected replay. This is a single-store test, not evidence of a protected runner, current authoritative revocations or cross-region consistency.

[Deployment review](https://github.com/voceassociation/github/actions/runs/50522799251) against bed95c08d23cc5549e6fabdb8fb23bb70ed802a1: Qwen and Kimi matched all seven literal checks. IBM Granite missed workflow_dispatch so its job failed. All three found no explicit releaseGate, Ed25519, revocation or consumeNonce in the federation deployment job. No inference about other services from this excerpt. Deployment review remains red. No production release.
