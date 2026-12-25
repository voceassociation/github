# VOCE Evidence Passport

**Snapshot: 25 December 2026 — review candidate**

VOCE Association | [voce.life](https://voce.life/) | Public research and software evidence

This passport links verifiable evidence to the precise asset and version. It is documentation, not an independent certification, ranking, membership, attestation or production release. **ARGOS HOLD** remains in effect.

## Read the evidence

| Asset | Status | Evidence |
|---|---|---|
| Quantum SDK v0.1.0 | Public released package | [npm](https://www.npmjs.com/package/voce-quantum-sdk) |
| Quantum SDK hardening candidate | Open draft PR; 4 exact-head workflow runs completed successfully | [PR #178](https://github.com/voceassociation/github/pull/178), [SDK CI](https://github.com/voceassociation/github/actions/runs/51454162213) |
| CPU/GPU/QPU | Local CPU and simulator/reference evidence exists on the candidate; comparable external performance results are not established | [Multibackend](https://github.com/voceassociation/github/actions/runs/51454162056), [Qiskit](https://github.com/voceassociation/github/actions/runs/51454162053) |
| Public Research MCP | Previous publication documented; live registry recheck pending | [Distribution dossier](../mcp-distribution.md) |

The SDK candidate is commit `d6405d768c23ad5160eefe5ed61f88016760de7c`. PR #178 reports 12/12 JS tests and 100% source-line / 97.01% source-branch / 100% source-function coverage. These are not provider performance scores. The exact-commit workflow status was independently retrieved through GitHub, but test counts are from PR evidence. Physical hardware execution and release attestation are not claimed. Candidate package preflight passed; OIDC staging skipped. Artifact 17714421309 expires 2026-12-30T22:33:07Z. Archive checksum is exposed in JSON; preserve scope and original citations.

## External discovery

- [Research Software Directory](https://research-software.dev/): registration request sent. Confirm hosted instance, organization registration and released SDK record.
- [WorkflowHub](https://workflowhub.eu/): registration request sent. Service holiday downtime through 2027-01-04T12:00:00Z; submit only an authorized executable research workflow and actual RO-Crate after reopening.
- [Metriq / Unitary Foundation](https://metriq.info/): contributor enquiry sent. Confirm current metriq-gym contribution requirements; real hardware evidence and zero-cost authorization required before external result.
- [MLCommons / MLPerf](https://mlcommons.org/get-involved/): eligibility enquiry sent. Confirm no-fee membership and benchmark submission eligibility; no agreements signed; do not label affiliate status as submission eligibility.
- [Software Heritage](https://www.softwareheritage.org/): identifier enquiry sent. Check existing npm archive; scope to published SDK only, never bulk archive mixed-rights repository.
- [OpenRank / OpenDigger](https://open-digger.cn/en/docs/user-docs/intro): maintainer enquiry submitted ([issue #1841](https://github.com/X-lab2017/open-digger/issues/1841)). Three public endpoint checks returned `NoSuchKey`; data absent at checked paths, not a zero rank.
- [LF AI & Data Landscape](https://github.com/lfai/lfai-landscape/blob/main/README.md): eligibility unverified. Verify project is scoped open source, qualifying category, logo and normal 300-star threshold; do not inflate stars or claim membership.

## Machine-readable files

- [evidence-passport.json](evidence-passport.json): dated claims, status, scope, evidence identifiers, immutable candidate SHA, external discovery and ranking policy.
- [ro-crate-metadata.json](ro-crate-metadata.json): descriptive RO-Crate metadata for this evidence collection, **not a scientific workflow submission or validation**.
- [codemeta.json](codemeta.json): metadata of the existing scoped public SDK; not of the entire mixed-rights repository.
- [CITATION.cff](CITATION.cff): suggested software citation metadata, not a DOI.

Any downstream external publication must preserve qualifiers and verify current links. Never publish personal/clinical data, private artifacts, keys or the full mixed-rights corpus. For actual benchmark records, include benchmark protocol, workload/version, hardware or simulator, provider, raw measurement units, costs, configuration, execution date, comparative cohort, reproducible sources, and validation. Do not invent a numerical score or rank. Do not change main, production, release gates, billing or license scope through this passport.
