# VOCE Quantum Evaluation — shared local pilot

Status: experimental CPU simulator, callable from the common 800-slot coordinator when an operator has checked out this repository. Configuration coverage does not establish 800 running agents, a hosted service or access from VOCE Business.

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

## Next stage: hosted service

VOCE Intelligence would provide an authenticated research API and job queue. CPU/GPU baselines, versioned datasets and seeds, simulation, cost estimation, ARGOS independent review and a result ledger precede optional hardware access. Hardware adapters for IBM Quantum or Amazon Braket are **not implemented** by this pilot. They require provider credentials, reviewed terms, region and data-flow assessment, per-tenant quotas, hard cost ceilings and approval for spending. Never place credentials or patient, genomic or confidential records in this public repository or in a QPU task. Actual research benefit requires comparison with the strongest relevant classical method and independent validation.

Reference: [Living Lab doctrine](VOCE-LIVING-LAB.md), [Global Agent Network](VOCE-GLOBAL-AGENT-NETWORK.md), and [shared regional configuration](../data/voce-global-agent-network.json).
