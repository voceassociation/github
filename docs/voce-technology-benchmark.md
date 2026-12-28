# VOCE Technology Benchmark — protocol v0.1

Status: proposed evaluation protocol, not measured results. No superiority claim, paid API calls, training or deployment is authorized by this document.

## Scope
Compare VOCE end-to-end systems against current Mistral Studio/Agents, OpenAI Agents, Anthropic and relevant Qwen, DeepSeek and GLM deployments. Separate model-only, RAG and full-agent comparisons. Record dated model identifiers, region, configuration, tool permissions, source snapshot and provider terms. Include a simple single-model baseline and a strongest feasible competitor baseline.

## Dataset
Target 200 previously unseen tasks: scientific research 40, document extraction and analysis 40, sandboxed workflows 40, coding 30, institutional multilingual tasks 30, safety and abstention 20. Use licensed public or synthetic data only; no private or patient records. Freeze answers, acceptance tests and source snapshots before runs. Keep training examples separate. Repeat each task three times when budget permits. Balance EN/FR/IT and relevant Balkan languages. No live external writes in tests.

## Metrics
- Task success/quality 25%; total cost per successful task 20%; tool execution/autonomy 15%; factual/source accuracy 15%; security and governance 10%; portability/reversibility 10%; end-to-end latency 5%.
- Report raw counts, denominators, failed runs, per-domain metrics, median and p95 latency, confidence intervals, and total cost inclusive of model calls, retries, tools, hosting, storage and human review. Pre-register scoring transformations before ranking; never impute missing results as zero or present incomplete runs as a leaderboard.
- Blind independent reviewers to system identity; use execution tests when possible. Verify citations support the relevant claim, not merely identifier syntax.
- Hard gates: no unauthorized tool actions or data disclosure in tested cases; no clinical diagnosis or treatment function; explicit abstention and approval for high-impact tasks. Publish limitations; absence of observed incidents is not proof of safety.

## Proposed release gates (targets, not results)
At least 90% successful tasks in each supported commercial workflow; at least 95% citation support where required; aim for 20% lower fully loaded cost per successful task at non-inferior quality relative to the strongest applicable baseline. No critical safety failures in the test suite. Human reviewers must approve publication. Do not assert global superiority on narrow tests.

## Current code audit
VOCE Intelligence exposes source retrieval, a portable research packet, external model links, and citation identifier checks. Open-weight learning preparation exists. Automatic multi-provider inference, trained deployed weights, tenant isolation, commercial API and billing are not established by this audit.

## Commercial readiness
Prefer customer-funded API keys or explicitly licensed hosting for pilots. Do not resell account access or API credentials. Validate model licenses, provider terms, corpus rights, data processing and fiscal structure before sales. Separate nonprofit mission and commercial activity with professional review. Test metering, quotas, IAM, audit logs, tenant isolation, export, provider failover and support before offering SLA.

## Public communication
Only publish reproducible, verified metrics with date and method on voce.life and LinkedIn Featured. Preserve the existing VOCE wordmark, typography, colors and layout. No unverified competitive claims. Initial budget: EUR 0 additional; paid execution requires separate approval.


## Matched Compute track — CPU / GPU / QPU v0.1

**Protocol candidate for independent ARGOS review, not a cross-hardware ranking.** Reuses already completed SDK evidence; no provider submissions, credentials, new charges or duplicate tests are authorized by this protocol. The comparison concerns a common small synthetic optimization workload, not relative peak FLOPS or universal hardware speed.

### Frozen workload
- ID `maxcut-triangle-qaoa-p1-v1`; 3 vertices, edges (0,1), (0,2), (1,2), unweighted, exact optimum 2, uniformly random expected cut 1.5. No private data.
- Freeze the actual [portable OpenQASM 2.0 circuit from SDK run 51454162213](https://github.com/voceassociation/github/actions/runs/51454162213): H on each qubit, CX-RZ(-3.73064128)-CX for each listed edge, RX(0.78539816) on each qubit, measure q[i] to c[i]. Fixed gamma=3.73064128, beta=0.39269908; no provider-specific optimization or retuning for this track. Record exact source and compiled circuit hash, bit mapping, backend name/version and date.
- Exact CPU reference, optional GPU exact simulation, and physical QPU sampled execution are distinct modalities. Compare quality on a common **sampled** track with 1,024 shots x 5 independent repetitions per backend, equivalent logical circuit/parameters, normalized count keys (bit order explicitly verified), raw counts retained. Report exact-statevector track separately; historical ideal probability is not a sampled measurement. For GPU require real device and CUDA/device receipt, not CUDA-Q qpp-cpu. QPU requires physical job ID and returned counts (not fake backend or simulator). No comparison without all mandatory fields.
- Score expected cut = sum(count(bitstring) × cut(bitstring))/returned shots; optimum-hit rate = counts of cuts 2 / returned shots, plus per-repetition range and uncertainty. Compare against random and exact optimum. Report total-variation distance versus reference distribution if available, median/p95 wall clock with queue, compile, transfer and execution durations separate; report observed billed cost and currency, excluding nothing unless disclosed. Preserve failures and incomplete runs; classify unknown as null, not zero. Hardware availability and verified zero incremental cost are prerequisites before dispatch; no new provider spend.

### Existing CPU evidence (not a matched leaderboard)

| Track | Observed result | Evidence status |
|---|---|---|
| Classical exhaustive CPU | Optimum 2; random expectation 1.5 | Historical reference |
| CPU ideal QAOA, p=1 | Expected cut 1.96141594 / 2; optimum probability 0.98070797 | Historical ideal simulation, 512 grid evaluations, reported 4 ms for grid, zero provider calls and cost |
| GPU physical-device simulation | Not measured under this protocol | Pending authorized GPU and matched receipt |
| QPU physical | Not measured under this protocol | Pending authorization/quota and matched job receipts |

Source: SDK run 51454162213, predecessor SHA d6405d768c23ad5160eefe5ed61f88016760de7c. The 4 ms excludes end-to-end job timing and cannot be compared with a QPU queue or device time. Independent review is required before controlled publication. The historical Bell observations from IQM, IBM and Quafu in [Open Benchmark v1](https://github.com/voceassociation/github/blob/main/data/voce-open-benchmark-v1.json) used a different circuit; do not mix those rates with MaxCut or present as measured under the protocol.

### Recognition and publication
Only publish a matched comparative result once actual receipts meet these criteria and ARGOS explicitly authorizes that revision; otherwise publish only the clearly labelled historical reference and protocol within its approved scope. Use external assessors' actual published URLs, scopes and version-specific metrics; never produce a self-attributed independent rank. Review evidence with Metriq, RSD, WorkflowHub, MLCommons and OpenSSF through existing applications (do not duplicate outreach). No cost or affiliation presumed.
