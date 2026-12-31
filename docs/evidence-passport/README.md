# VOCE Evidence Passport

## Intelligence beyond a single stack. Evidence behind every claim.

**Hybrid computing · Agentic intelligence · Research-grade transparency**

VOCE brings together research intelligence, hybrid compute discovery, open software and traceable evidence. Designed for enterprises, universities and research institutions seeking to evaluate emerging technologies without committing prematurely to a single model or provider.

[Explore VOCE](https://voce.life/) · [Explore computing](https://voce.life/compute) · [Discuss a research or integration pilot](mailto:contact@voce.life?subject=VOCE%20Evidence%20Passport%20-%20Pilot)

---

### A more intelligent way to access, evaluate and integrate technology

| VOCE capability | Value for your organisation |
| :--- | :--- |
| **[VOCE Compute](https://voce.life/compute)** | Compare CPU, GPU and QPU options, understand available execution routes and make better-informed infrastructure choices. |
| **[VOCE Intelligence API](https://voce.life/compute#intelligence-api)** | Explore research intelligence, citation-ready knowledge and operator-controlled AI workflows through a documented interface. |
| **[VOCE Open Benchmark](https://voce.life/compute#open-benchmark)** | Examine raw observations and source receipts, bringing greater transparency to technology evaluation. |
| **[VOCE Quantum SDK](https://www.npmjs.com/package/voce-quantum-sdk)** | Start exploring quantum optimisation with an accessible, Apache-2.0 local QAOA/MaxCut research toolkit. |
| **[VOCE Public Research / MCP](https://voce.life/mcp-connect)** | Discover a standards-based approach to multilingual public research and citation retrieval for connected AI workflows. |
| **[ARGOS](https://voce.life/argos)** | A governance approach that connects technical evaluation, evidence provenance and independent release review. |

The Compute, Intelligence API and Open Benchmark services have documented research-pilot interfaces; local inference and compute execution require configured operator environments. [Developer documentation](https://github.com/voceassociation/github/blob/54c34d3b4c67319f74d7debe0a6dca85f615fb94/services/voce-platform/README.md). Remote QPU jobs are separately authorised; discuss requirements and delivery scope with VOCE.

### Evidence you can inspect

**3 physical QPU backends · 5 successful SDK candidate CI workflows · 12/12 JavaScript tests · 100% source-line coverage**

Three historical hardware observations from 11 December 2026 illustrate how VOCE documents execution results across different quantum ecosystems. Each observation used a two-qubit Bell-style circuit with 1,024 shots.

| Quantum hardware | Observed even-parity fraction | Source |
| :--- | ---: | :--- |
| IQM · Garnet | 96.29% | [Execution receipt](https://github.com/voceassociation/github/actions/runs/48888194130) |
| IBM Quantum · ibm_marrakesh | 75.98% | [Execution receipt](https://github.com/voceassociation/github/actions/runs/48887128714) |
| Quafu · Shenglian | 74.32% | [Execution receipt](https://github.com/voceassociation/github/actions/runs/48860362243) |

[Inspect raw counts and methodology](https://github.com/voceassociation/github/blob/54c34d3b4c67319f74d7debe0a6dca85f615fb94/data/voce-open-benchmark-v1.json). These observations represent the fraction of measured outcomes 00 or 11, not state fidelity, quantum advantage or an overall provider ranking. Different execution conditions and single samples apply. The historical hardware experiments are distinct from the SDK candidate's local tests; ARGOS review of the benchmark is pending.

The next SDK candidate demonstrates engineering progress: [12/12 JavaScript tests, 100% source-line coverage, 97.01% branch coverage and 100% function coverage](https://github.com/voceassociation/github/pull/178), reported at the exact candidate revision. Five successful CI workflows, including the ARGOS HOLD-path test, were verified at the new exact candidate revision on 26 December 2026. Explore the [released SDK v0.1.0](https://www.npmjs.com/package/voce-quantum-sdk) separately from the [candidate evidence](https://github.com/voceassociation/github/pull/178).

### Work with VOCE

**Enterprises:** Explore a scoped technology evaluation or research integration around compute selection, model interoperability and traceable intelligence workflows.

**Universities and research centres:** Explore reproducible computational experiments, open software, citation-ready research and methodological collaboration.

**Technology partners and investors:** Examine the software ecosystem, provider interoperability work and transparent technical evidence to inform partnership and due diligence discussions.

Every proposed engagement begins with a defined research or integration objective, the appropriate environment, measurable acceptance criteria, and a scoped proposal.

**[Start a conversation with VOCE](mailto:contact@voce.life?subject=VOCE%20Evidence%20Passport%20-%20Partnership)**  
[voce.life](https://voce.life/) · [Developer ecosystem](https://github.com/voceassociation) · **contact@voce.life**

---

### International discovery

VOCE has initiated research-software, reproducibility and benchmark discovery enquiries with Research Software Directory, WorkflowHub, Metriq / Unitary Foundation, MLCommons and Software Heritage. A [maintainer enquiry has been opened with OpenDigger](https://github.com/X-lab2017/open-digger/issues/1841) to establish the availability of authentic OpenRank metrics. These are discovery and contribution pathways, with acceptance and external ranking to be confirmed. [Detailed records and next actions](evidence-passport.json).

### Evidence and governance

Snapshot: **26 December 2026.** This communication is a review candidate; independent ARGOS validation and final release authorisation are tracked separately.

| Evidence layer | Direct source |
| :--- | :--- |
| Existing SDK package | [npm v0.1.0](https://www.npmjs.com/package/voce-quantum-sdk) |
| Candidate engineering tests | [SDK CI](https://github.com/voceassociation/github/actions/runs/51991402968) · [Qiskit reference](https://github.com/voceassociation/github/actions/runs/51991402624) · [Multibackend local reference](https://github.com/voceassociation/github/actions/runs/51991402635) · [Package preflight](https://github.com/voceassociation/github/actions/runs/51991402644) · [ARGOS HOLD](https://github.com/voceassociation/github/actions/runs/51991402629) |
| Historical hardware research | [Raw counts, conditions and receipts](https://github.com/voceassociation/github/blob/54c34d3b4c67319f74d7debe0a6dca85f615fb94/data/voce-open-benchmark-v1.json) |
| MCP publication | [Distribution dossier](../mcp-distribution.md) (historical publication, live registry recheck pending) |
| Evidence provenance | [Structured evidence passport](evidence-passport.json) · [RO-Crate metadata](ro-crate-metadata.json) · [CodeMeta](codemeta.json) · [Software citation](CITATION.cff) |

The candidate commit is `a68fd45505ed0f2c667c473119d2e4a86de1ac68`. Coverage figures describe candidate source tests, not provider performance. The package preflight succeeded; direct stage is denial-only and was skipped. The package tarball SHA-256 is `41ab9fe8ffb57b548b9016e351909023dbbd6297b0ef9532eafd64f31490103a`; [the exact-head artifact](https://github.com/voceassociation/github/actions/runs/51991402644/artifacts/17928383807) expires 2 January 2027, 18:41 UTC. The structured evidence retains earlier revisions as historical only. No publication of 0.1.1 or independently authorized release is implied. Local CUDA-Q CPU and simulator/reference tests are distinct from GPU benchmarks and physical QPU measurements. Comparable external CPU/GPU/QPU performance rankings and independent release approval remain to be established; ARGOS HOLD applies to commissioning. The descriptive RO-Crate is metadata for this evidence collection, not a scientific workflow submission. No endorsement or affiliation is implied by provider references or discovery enquiries.

**Compliance readiness:** scoped ISO information-security, privacy, AI governance, quality, continuity and service-management controls and applicable SOC 2 Trust Services Criteria are readiness targets. Candidate CI and HOLD checks are limited technical evidence, not certification or independent CPA attestation. The structured evidence identifies the main control families and unverified operating evidence; regulated medical standards are conditional on a separate product classification.

**VOCE — No one left unheard.**  
VOCE Association · [voce.life](https://voce.life/)
