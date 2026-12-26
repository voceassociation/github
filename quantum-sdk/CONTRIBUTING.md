# Contributing to VOCE Quantum SDK

Scope: the Apache-2.0 files in this directory only; other VOCE research, trademarks and repository material retain their existing rights. See [LICENSE](LICENSE), [NOTICE](NOTICE), [README](README.md) and [Code of conduct](CODE_OF_CONDUCT.md).

## Contribution process

1. Open an [issue](https://github.com/voceassociation/github/issues) identifying quantum-sdk, the affected version/commit, a minimal synthetic reproduction and expected versus actual result. Never include credentials, personal or patient data. English is accepted; French and Italian are welcome.
2. Fork or create a separate branch from main; keep changes narrowly scoped to the SDK. Submit a pull request against main referencing the issue. Explain behavior, compatibility, dependency changes, security implications and the tests performed. Do not change unrelated components or circumvent protected branches.
3. For each functional change or bug fix, add regression tests. New interfaces must document supported inputs, output schema, errors, limits and runnable examples. Use consistent JavaScript/Python style, explicit input validation and least privilege; avoid new dependencies unless justified. Preserve SPDX and attribution notices. Do not introduce credentials or confidential datasets.
4. Require independent review and passing required CI for the exact proposed commit. Record the commit SHA, test commands, actual outcomes, environment and known limitations. ARGOS release gates and independent authorization remain mandatory; no direct commits, production deployment, external cloud submission or package publication from this process without the applicable approvals.

## Local verification

From the repository root, change to quantum-sdk. Node.js 20+ is required for JavaScript. Run:

    npm test
    node voce_quantum_eval.mjs example.json
    node voce_quantum_gateway.mjs local-cpu example.json

For the experimental Python integration, use an isolated virtual environment and the pinned dependencies:

    python -m pip install -r requirements-qiskit.txt
    python -m unittest -v test_graph_validation test_voce_qiskit

The multibackend matrix requires installation of the corresponding adapter and an explicit VOCE_PROVIDER (e.g. pennylane); see MULTIBACKEND.md. The dependency-free validation tests run without Qiskit.

Only local/synthetic examples are authorized by default. Do not run physical hardware or incur charges. Record the exact dependency versions and failed cases; local results do not establish GPU, QPU, clinical or production validation.

## Security and release evidence

Report ordinary defects through the issue tracker; for potentially sensitive vulnerabilities use the confidential contact described in [SUPPORT.md](SUPPORT.md), not public issues. Do not send exploit details until the maintainer confirms a suitable confidential channel. The maintainer should triage and acknowledge within 14 days, coordinate disclosure and provide a regression test for fixes. This is a proposed service target, not demonstrated historical performance.

Before a release, require review of dependency inventory and vulnerability scan, static code analysis, secret checks, tests, release notes with known vulnerability fixes, artifact integrity and provenance; record actual results and reconcile them to the exact release SHA. No claim is made that all these checks are already installed or passing. Existing ARGOS and publishing approvals cannot be bypassed.

OpenSSF evidence record: https://www.bestpractices.dev/en/projects/18476/passing . Only criteria supported by publicly verifiable evidence should be marked met. Follow the living-lab execution and evidence rules in [VOCE-LIVING-LAB.md](../docs/VOCE-LIVING-LAB.md).

