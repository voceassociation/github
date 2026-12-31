# VOCE Quantum — experimental MaxCut toolkit

A dependency-free JavaScript reference toolkit for small QAOA MaxCut evaluations and portable OpenQASM 2.0 circuit generation. Part of VOCE's research programme: https://voce.life/quantum.

## Install the published Python SDK v0.2.0

The installable Python package implements weighted MaxCut with configurable QAOA depth, native SciPy optimization and injectable Qiskit V2 primitives. There is no fixed eight-vertex limit; available memory and backend capacity constrain problem size. The exhaustive classical reference is optional and separately limited.

```sh
python -m pip install voce-quantum==0.2.0
```

For development from source:

```sh
cd quantum-sdk
python -m pip install '.[runtime,test]'
python -m pytest tests -v
```

```python
from voce_quantum import solve
result = solve(3, [(0,1,2.0),(1,2,3.0)], reps=2, baseline=True)
print(result["best_cut"], result["best_score"], result["exact_optimum"])
```

See [Qiskit workflow and API guide](QISKIT_WORKFLOW.md) for local and IBM Runtime simulation examples. [Python v0.2.0 is published on PyPI](https://pypi.org/project/voce-quantum/0.2.0/); native publication and clean-install verification succeeded in [run 52364787140](https://github.com/voceassociation/github/actions/runs/52364787140). No physical QPU execution or quantum advantage is claimed.

## Legacy Python reference (v0.1 integration)

A research/educational application for unweighted MaxCut graphs of 2–8 vertices, not a production-ready biomedical SDK. The Python module exposes circuit construction, exact classical optimization and local Qiskit statevector evaluation.

```sh
cd quantum-sdk
python -m pip install -r requirements-qiskit.txt
python -m unittest -v test_voce_qiskit
python -c 'from voce_qiskit import evaluate; print(evaluate(3, [(0,1),(1,2)], .3, .7))'
```

The pinned requirements include IBM Runtime. SamplerV2 was tested on FakeManilaV2 (128 shots); physical hardware requires an authorized backend and explicit opt-in. It has not been hardware validated; no cloud submission is performed in CI. No clinical use, GPU execution or quantum advantage is demonstrated.

## Install the published JavaScript SDK

```sh
npm install voce-quantum-sdk@0.1.0
```

The npm package exposes the JavaScript gateway and evaluator. Its version is independent of Python; check [npm](https://www.npmjs.com/package/voce-quantum-sdk) for the current release. A source version alone is not proof of publication. The Python package is available separately on PyPI.

## Run the original JavaScript reference

Requires Node.js 20 or newer. No credentials, package installation or cloud account needed.

```sh
cd quantum-sdk
npm test
node voce_quantum_eval.mjs example.json
node voce_quantum_gateway.mjs local-cpu example.json
```

The reference evaluator uses an ideal CPU state-vector simulator for 2–8 vertices and compares the result with an exhaustive classical optimum. The gateway exports a portable circuit and can describe candidate providers; it does not submit to hardware. No clinical validation, hardware execution or quantum advantage is claimed by this SDK.

The JavaScript reference uses only Node.js built-ins; the Python integration uses Qiskit and IBM Runtime. The input is a small public or synthetic unweighted graph, not a patient record. Both legacy reference implementations accept 2–8 vertices and 1–28 unique undirected edges, with integer endpoints in the vertex range and no self-loops. JavaScript accepts only own graph fields `dataClass`, `vertices`, and `edges`; CLI input must be a regular JSON file of at most 8192 bytes. The Python adapter accepts lists or tuples of endpoint pairs and finite integer or floating-point angles (including the derived RX angle); invalid inputs raise ValueError. This bounds the local simulation only, not arbitrary caller code or physical hardware. The v0.2 Python package additionally supports weighted graphs; its scaling limits and validation rules are described above.

## Scope and licence

Apache-2.0 applies only to the standalone files in this directory, as released by VOCE Association. The software is copied from the association's existing public research reference implementation; no corpus, publications, patient data, credentials or third-party SDKs are included. Other repository files, VOCE trademarks and the scientific/editorial corpus are not relicensed. See LICENSE, NOTICE and ../CORPUS_RIGHTS.txt.

Source provenance: original scripts/voce_quantum_eval.mjs and scripts/voce_quantum_gateway.mjs at commit 7e02f04a610ed795672947723f6e9631a7bedc2e. SPDX headers added; package metadata, example and tests are new. The JavaScript SDK is also publicly distributed as [voce-quantum-sdk@0.1.0](https://www.npmjs.com/package/voce-quantum-sdk/v/0.1.0). The npm registry lists VOCE as maintainer; the package does not include the Python integration or proprietary corpus.

## Discover and cite

[Research page](https://voce.life/quantum) · [Source](https://github.com/voceassociation/github/tree/main/quantum-sdk) · [PyPI](https://pypi.org/project/voce-quantum/) · [npm](https://www.npmjs.com/package/voce-quantum-sdk) · [Hugging Face demo](https://huggingface.co/spaces/Voceassociation/voce-global-intelligence).

Cite the exact release and source commit. See [benchmark methodology](GLOBAL_BENCHMARKS.md), [Python API](QISKIT_WORKFLOW.md) and [changelog](CHANGELOG.md). Registry listings do not establish a comparative rank.

## Community

[Code of conduct](CODE_OF_CONDUCT.md) · [Support](SUPPORT.md) · [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md). We adhere to the [Qiskit Code of Conduct](https://qisk.it/coc).

## Connected technology discovery

Explore the complementary MCP research, agent profiles and predictive experiments. [VOCE technology discovery](../docs/VOCE-GROWTH-ENGINE.md) · [Follow VOCE on LinkedIn](https://www.linkedin.com/in/voce-association-0030763b6/). These links are optional documentation, not a change to runtime output or publication policy.
