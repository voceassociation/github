# VOCE Quantum SDK

A dependency-free JavaScript reference toolkit for small QAOA MaxCut evaluations and portable OpenQASM 2.0 circuit generation. Part of VOCE's research programme: https://voce.life/quantum.

## Run

Requires Node.js 20 or newer. No credentials, package installation or cloud account needed.

```sh
cd quantum-sdk
npm test
node voce_quantum_eval.mjs example.json
node voce_quantum_gateway.mjs local-cpu example.json
```

The reference evaluator uses an ideal CPU state-vector simulator for 2–8 vertices and compares the result with an exhaustive classical optimum. The gateway exports a portable circuit and can describe candidate providers; it does not submit to hardware. No clinical validation, hardware execution or quantum advantage is claimed by this SDK.

The only runtime imports are Node.js built-ins. The input is a small public or synthetic unweighted graph, not a patient record. See the validation rules in the source.

## Scope and licence

Apache-2.0 applies only to the standalone files in this directory, as released by VOCE Association. The software is copied from the association's existing public research reference implementation; no corpus, publications, patient data, credentials or third-party SDKs are included. Other repository files, VOCE trademarks and the scientific/editorial corpus are not relicensed. See LICENSE, NOTICE and ../CORPUS_RIGHTS.txt.

Source provenance: original scripts/voce_quantum_eval.mjs and scripts/voce_quantum_gateway.mjs at commit 7e02f04a610ed795672947723f6e9631a7bedc2e. SPDX headers added; package metadata, example and tests are new. This is a source distribution, not an npm publication.
