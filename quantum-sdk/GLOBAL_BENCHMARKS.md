# Comparative research targets (preliminary)

This is a source-based landscape, not a ranking or an interoperability certification. Comparison against VOCE must use pinned versions, identical synthetic problem instances, classical baselines, recorded hardware and runtime, and reproducible results. No cloud provider is contacted by this document.

- Alibaba ACQDP: tensor-network circuit simulation. Source: https://github.com/alibaba/acqdp . Potential research direction: measure simulation memory and time against local Qiskit on the same circuits. No performance claim.
- Tencent TensorCircuit: tensor-network framework with hybrid CPU/GPU/QPU workflows and automatic differentiation. Source: https://github.com/tencent-quantum-lab/tensorcircuit . Potential research direction: matched local circuit outputs and optimization evaluation costs. GPU and cloud access are not established.
- India QpiAI Quantum SDK: Apache-2.0 SDK with simulator and QCloud integration according to https://github.com/qpiai/quantum-sdk . Candidate direction: compare local simulator results and study the job abstraction. No QCloud job or quota has been tested here.
- UAE TII/Qibo: open-source framework with simulator and hardware backends; https://github.com/qiboteam/qibo and https://www.tii.ae/news/tii-launches-cloud-service-providing-access-house-quantum-processing-units . This PR includes an experimental Qibo NumPy numerical adapter; results must be checked at the current commit. It does not access TII hardware.
- MGX / MetaGPT X: a multi-agent development product, not a quantum simulator. https://github.com/FoundationAgents/MetaGPT . Relevant comparison: task decomposition, evidence and review workflow; no provider independence, performance or compatibility is inferred.

Commercial or public release requires validation of all applicable licences and provider terms, user consent where needed, the ARGOS release gate, and final VOCE authorization. No claim of global top-30 status is made: the field, population, ranking method and independently reproduced scores are not yet defined.
