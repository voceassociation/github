# VOCE Quantum Evaluation — shared local pilot

Status: experimental CPU simulator, callable from the common 800-slot coordinator when an operator has checked out this repository. Configuration coverage does not establish 800 running agents, a hosted service or access from VOCE Business.

## Hardware runs on 11 December 2026

Dedicated GitHub Actions workflows submitted a two-qubit Bell circuit and retrieved 1,024 measurements per device. The shared web gateway uses a CPU simulator.

| Device and run log | 00 | 01 | 10 | 11 |
| --- | ---: | ---: | ---: | ---: |
| [Quafu Shenglian](https://github.com/voceassociation/github/actions/runs/48858503290) | 387 | 141 | 122 | 374 |
| [IBM Marrakesh](https://github.com/voceassociation/github/actions/runs/48887128714) | 361 | 71 | 175 | 417 |
| [IQM Garnet](https://github.com/voceassociation/github/actions/runs/48888194130) | 518 | 22 | 16 | 468 |

Each row records one run in the computational basis. These counts verify circuit submission and result retrieval. A performance ranking or an entanglement test would require additional experiments.

## Call

Save a file containing only a public or synthetic unweighted graph:

```json
{"dataClass":"synthetic","vertices":3,"edges":[[0,1],[1,2],[0,2]]}
```

From the repository root run:

```sh
node scripts/voce_global_slots.mjs quantum-evaluate europe-balkans--statistician en graph.json
```

Every one of the 80 profiles across ten regional cohorts uses the same coordinator. A call verifies the slot ID and planned language before invoking `scripts/voce_quantum_eval.mjs`. The tool is also callable directly with `node scripts/voce_quantum_eval.mjs graph.json`. No model, provider account, API key or paid QPU is required. The graph has 2–8 vertices and at most 28 unique edges. The input contains no descriptions or patient information and is limited to 8192 bytes. A configuration can call the tool only where the operator has installed this checkout and Node.js.

## Evidence returned

The tool solves MaxCut exactly by enumerating every cut, calculates the random-cut expectation, and simulates an ideal QAOA circuit with one cost layer and one mixing layer across 512 fixed parameter pairs. It records the best expected cut, probability of sampling an optimal cut, local elapsed time, and zero cloud calls. The metrics are deterministic except elapsed time. This tiny benchmark checks the execution and comparison contract; it cannot establish a quantum speedup or biomedical value.

Use `node tests/voce_quantum_eval.mjs` to test the exact baseline, simulator output, blocked extra fields, and successful/invalid slot round trips. Each real host connection still requires its own verified test.

## Optional read-only cloud access checks

The account probes below check IBM Quantum Open and QUAFU (China) in read-only mode. QUAFU circuit execution has a separate manual workflow. An account administrator must create a provider account and key privately. Never paste keys into GitHub, chat or task JSON.

On a trusted host with Python 3.9+ and the relevant official SDK installed:

```sh
python3 -m pip install qiskit-ibm-runtime
# Set IBM_QUANTUM_API_KEY in the host's private secret store.
python3 scripts/voce_quantum_provider_probe.py ibm
```

Or:

```sh
python3 -m pip install quafu-sdk
# Set QUAFU_API_KEY in the host's private secret store.
python3 scripts/voce_quantum_provider_probe.py quafu
```

The IBM probe restricts automatic instance selection to the Open plan in us-east. The QUAFU probe reads account identity and real-device quota. Neither submits a job. A successful probe proves authenticated read access only, not a working hardware task or biomedical value. The 800 regional configurations must never receive these secrets; a single governed coordinator would later expose a quota-limited job interface.

Provider documentation: [IBM authentication](https://quantum.cloud.ibm.com/docs/en/ibm-quantum-compute/initialize-account), [IBM Open plan](https://quantum.cloud.ibm.com/docs/en/ibm-quantum-platform/plans-overview), [QUAFU SDK authentication](https://quafu.com.cn/en/docs/sdk/login), [QUAFU quotas](https://quafu.com.cn/en/docs/sdk/results).

### Manual QUAFU repository access check

The [QUAFU access workflow](../.github/workflows/voce-quafu-access.yml) can run the read-only probe in GitHub Actions after a VOCE administrator creates an API key in QUAFU's Account > API & authorizations and stores it as the `QUAFU_API_KEY` **environment secret** in the protected `quantum-access` GitHub Actions environment. The workflow is manual only, restricted to the VOCE repository's main branch, read-only on GitHub, and does not submit a circuit. Start it through Actions > VOCE Quantique — QUAFU access check > Run workflow. A successful run confirms authenticated access and quota, not quantum hardware execution. Account browser cookies cannot be used by this workflow.

A key is a long-lived credential. Create one for this integration, give it a descriptive name, never paste it in chat, code, logs or an issue, and revoke it in QUAFU if compromised. An administrator must first create the `quantum-access` environment in repository Settings > Environments, restrict deployment branches to `main`, set required reviewers (and prevent self-review where appropriate), then add its `QUAFU_API_KEY` environment secret. The workflow will stay blocked until an environment reviewer approves it. See [GitHub environment controls](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) and [GitHub secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets). Do not put the key in repository-level secrets, which other workflows could reference. A manual workflow is not a hosted VOCE service; no regional configuration receives the key.

### Submit one Bell circuit to QUAFU

Run [VOCE Quafu hardware circuit](https://github.com/voceassociation/github/actions/workflows/voce-quafu-circuit.yml) manually on main using the same protected environment. The fixed two-qubit Bell circuit uses public synthetic input. The submit job checks normal task quota and chooses an online physical gate device at its minimum allowed shots (at most 1024). It selects a connected physical pair from device metadata, preferring confirmed edges and then higher reported edge fidelity. It submits a native H/CZ circuit once with the compiler disabled and records the job ID, target and requested shots. The collect job waits for measurements from that same device and logs the observed counts and actual shot total. The ideal distribution is 50% 00 and 50% 11. On 11 December 2026 the [Shenglian hardware run](https://github.com/voceassociation/github/actions/runs/48858503290) used physical qubits 74 and 81. The [read-only recovery](https://github.com/voceassociation/github/actions/runs/48858725256) returned 387 counts of 00, 141 of 01, 122 of 10 and 374 of 11. These single-basis counts measure correlations. Certifying entanglement would require additional measurements.

A fresh run may specify an exact hardware target. To retrieve a previous run's result or failure details without another submission, enter that GitHub run number (the ID in its URL) in the previous_run field. After a timeout you may also rerun only the failed collect job. To recover manually with the same QUAFU account and installed `quafu-sdk==0.3.0`, use `python scripts/voce_quafu_circuit.py collect JOB_ID DEVICE SHOTS` with the original receipt. If submission was interrupted before logging a receipt, inspect My jobs for the name `VOCE Bell RUN_ID` before starting a new run. The per-account normal quota counts tasks. Confirm account pricing before using a paid entitlement.

## Next stage: hosted service

VOCE Intelligence would provide an authenticated research API and job queue. CPU/GPU baselines, versioned datasets and seeds, simulation, cost estimation, ARGOS independent review and a result ledger precede optional hardware access. General-purpose hardware execution from the shared coordinator remains unimplemented. The manual QUAFU workflow above is limited to its synthetic Bell circuit. They require provider credentials, reviewed terms, region and data-flow assessment, per-tenant quotas, hard cost ceilings and approval for spending. Never place credentials or patient, genomic or confidential records in this public repository or in a QPU task. Actual research benefit requires comparison with the strongest relevant classical method and independent validation.

Reference: [Living Lab doctrine](VOCE-LIVING-LAB.md), [Global Agent Network](VOCE-GLOBAL-AGENT-NETWORK.md), and [shared regional configuration](../data/voce-global-agent-network.json).


## VOCE Quantum Gateway — research access layer (10 December 2026)

The shared coordinator now exposes a provider-neutral research route:

```sh
node scripts/voce_global_slots.mjs quantum-route europe-balkans--statistician en ibm-quantum graph.json
```

Provider identifiers: local-cpu, ibm-quantum, aws-braket, origin-quantum. Each route executes the existing local reference and emits a portable OpenQASM 2.0 circuit. It records requested and executed provider separately, with remoteSubmission=false, zero provider calls and zero additional provider cost. A remote selection is not a remote connection. The shared gateway has no network submission path. The separate QUAFU workflow above performs its own authenticated submission. Run the existing quantum regression test to check routing, privacy input gates, slot validation and local fallback.

| Provider | First activation gate | Official documentation |
| --- | --- | --- |
| IBM Quantum | Authorized Open Plan instance and remaining free quota verified; no paid plan | https://quantum.cloud.ibm.com/docs/en/ibm-quantum-platform/plans-overview |
| AWS Braket | Local SDK first; no cloud jobs without explicit cost approval | https://aws.amazon.com/braket/pricing/ |
| Origin Quantum (China) | Authorized QCloud credentials, eligibility, terms, data region and verified free quota | https://qcloud.originqc.com.cn/document/pyqpanda3-docs/en/tutorial/quantum-cloud-user-guide |

### Intended clinician and researcher workflow (not yet hosted)

An authenticated VOCE Health & Research entry point accepts a structured research question, selects an approved public or synthetic benchmark, routes to the local baseline, prepares a portable circuit and presents the evidence and uncertainty. A qualified research operator reviews the job before any external execution. A future private job queue must enforce per-user quotas, institutional permissions, explicit provider authorization and auditable receipts. Never transfer patient records, identifiable genetic data or confidential clinical information; do not use these results for diagnosis, treatment or individual decision-making. Initial research directions include molecular simulation, synthetic genomic feature-selection benchmarks and biomedical graph optimization; these are research hypotheses beyond the current small MaxCut implementation. No clinical benefit or quantum advantage is established.
