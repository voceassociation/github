# VOCE Health Industry Robotics — Phase 1

Internal VOCE reference pilot; tracked through issue #61. Reuses the existing MCP, predictive stack and Quantum SDK; no new registry, robot controller, secret or service identity.

| Track | Synthetic forecasting task | Quantum reference |
|---|---|---|
| Health operations | Aggregate hospital workload | Hypothetical shared-resource conflict graph |
| Industrial maintenance | Equipment signal with trend and shift | Hypothetical maintenance-window conflict graph |
| Robotics logistics | Aggregate throughput signal with shift | Hypothetical shared-resource conflict graph |
| Mobility and remote guidance | Aggregate fleet demand; no driving or guidance commands | Hypothetical resource conflict graph |
| Exoskeletons | Aggregate equipment utilisation; no rehabilitation protocol or actuation | Hypothetical equipment resource conflicts |
| Tourism OTA | Synthetic booking demand; no booking or payment | Hypothetical inventory conflict graph |
| Predictive energy | Synthetic aggregate load; no grid control | Hypothetical resource conflict graph |
| Predictive water | Synthetic aggregate demand; no pump or valve control | Hypothetical resource conflict graph |

The forecast and MaxCut references exercise two distinct components; they do not perform end-to-end scheduling or robot control. No personal data, real equipment telemetry, medical diagnosis, treatment, actuator commands, or autonomous control.

## Run offline now

From repository root, with Python 3 and Node:

```sh
python3 predictive-intelligence/health_industry_robotics.py
python3 -m unittest discover -s predictive-intelligence -p 'test_health_industry_robotics.py' -v
```

The standard offline CI runs the tests with no checkpoint download or provider calls. The classical baseline evaluates eight independent fixed-seed synthetic signals, with 24 held-out one-step observations after calibration per signal. The SDK evaluates eight bounded four-vertex graphs by ideal state-vector simulation, compared with exact classical MaxCut. These are component smoke tests only.

## Reuse the Chinese models, safely

Follow CHINESE-FORECASTERS.md, independently review pinned checkpoint custom code and dependencies, and provision an approved network-disabled, credential-free filesystem sandbox. Do not run on a credential-bearing CI runner. In that sandbox with the reviewed local checkpoints:

```sh
HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 python3 predictive-intelligence/health_industry_robotics.py --models-dir /local/checkpoints --reviewed-custom-code
```

Both pinned Time-MoE and Timer checkpoints are required in this mode. Their real CPU executions on 30 December are documented separately in benchmark-evidence-2026-12-30.json; they are not today's results. Compare policy to persistence and seasonal naive; report failures and avoid claims of universal superiority.

## MCP and IBM

- Reuse https://voce.life/mcp for public evidence only. Run the existing `node tests/mcp-public-probe.mjs` separately on an authorized online runner. No patient/industrial private data may be transferred.
- Reuse existing GitHub workflow `voce-ibm-quantum-access.yml` for authenticated read-only processor discovery from main, with its native quantum-access environment. No new job, cost, or credentials. Prior IBM hardware receipts do not establish today's hardware result.
- Use the already published VOCE Quantum SDK for ideal CPU simulation. A later IBM physical experiment must be separately scoped, explicitly authorized with verified free quota and compared against the exact classical graph; do not execute hardware automatically or use a QPU result as a control action.

## Release boundary

Internal offline pilot only. Preserve reviewed CI/CD. No additional paid compute, production clinical use, physical actuation or unrestricted external inference. The next gates: documented model/dependency review, real held-out non-sensitive equipment datasets with provenance, hardware-in-loop simulator, independent clinical/industrial review and operator authorization before any real-world integration. Client deployments remain under ARGOS governance.

## Commercial architecture — one shared platform, shared product lines

| Offering | First paid deliverable after validation | Commercial unit |
|---|---|---|
| VOCE Health Intelligence | Aggregate hospital capacity and equipment utilisation assessment | Pilot engagement, then site subscription |
| VOCE Industrial Intelligence | Offline predictive-maintenance and asset reliability benchmark | Site or asset fleet subscription |
| VOCE Robotics Intelligence | Simulation-based fleet workload and operational throughput assessment | Integration fee and fleet subscription |
| VOCE Autonomous Mobility & Remote Guidance | Fleet demand and digital-twin evaluation | Fleet or integration subscription |
| VOCE Exoskeleton & Rehabilitation | Equipment availability and simulation assessment | Rehabilitation centre or equipment fleet |
| VOCE Predictive Medicine | Research study design and non-clinical evidence assessment; no diagnosis or individual predictions | Scoped research engagement |
| VOCE Travel Intelligence (OTA) | Demand and occupancy forecast assessment | Property group, distributor or booking platform |
| VOCE Predictive Energy | Aggregate demand and efficiency analysis | Site or portfolio |
| VOCE Predictive Water | Aggregate demand and operational reliability assessment | Utility, city or network segment |

Owner-approved indicative EUR packages (31 December 2026): free public demonstration; sector predictive assessment €2,500–€10,000; industrial pilot €15,000–€50,000; hospital or robotics integration €30,000–€150,000; enterprise licence €2,000–€20,000/month; OEM/white-label by contract. These are indicative bands, not binding quotations; scope, eligibility, supplier rights, applicable tax, cost ceiling and contracting terms must be confirmed. The existing Compute payment lane remains inactive for this catalog until customer-specific gates pass. No order, invoice or subscription is automatically activated. The catalog is the single pricing source; Global Affairs uses it for region-specific review-only campaign briefs, not an automatic publishing or mailing bot.

### Unified capability layers

- **VOCE MCP:** public evidence, citations and discovery; separate authenticated interface for client data, never reuse public research endpoints for private requests.
- **VOCE Predictive:** shared model registry, CPU baselines, pinned Chinese Time-MoE and Timer adapters; qualification per dataset and domain.
- **VOCE Quantum SDK + IBM:** local QAOA/exact baseline; optional separately authorised IBM hardware study. Charge for the scoped study, not an unproven quantum advantage.
- **VOCE Compute:** existing authenticated job/receipt lane, CPU/GPU/QPU cost routing and bounded resource policies. Reuse existing client payment-before-execution gate; no duplicate checkout, scheduler or account.
- **VOCE Pulse:** shared monitoring and operational metrics; measure model drift, latency, accuracy and cost per trial. No new telemetry collection is enabled by this pilot.
- **ARGOS:** separate customer-operation approval, evidence and audit trail; not a gate on internal VOCE development. Client endpoints and entitlements require authentication and tenant isolation.
- **VOCE Health Task Force:** clinical and scientific review where relevant, with operational staff and safety engineers for the other domains. No clinical or actuator decision in the initial commercial pilot.

### Stage gates for monetisation

1. Internal synthetic evidence (this branch).
2. Reproducible isolated model runs and independent non-sensitive held-out dataset benchmarking.
3. Scoped customer statement of work, approved commercial price and data handling; native controls for internal work and ARGOS for customer operations.
4. Confirm payment/entitlement through the existing Compute operator lane; verify cost cap, tenant separation, test-only mode and rollback.
5. Deliver attributable report and receipt. Any production integration or real-world action is a separate validated release.

Commercial activation is denied until all relevant gates are documented. No new expenditure, medical claims, customer onboarding, credentials or robot commands are part of this change.

## Frontier expansion roadmap

Treat predictive medicine (oncology, longitudinal biomarkers, longevity) as a separate science and validation track; aggregate hospital operations is not disease prediction. Treat autonomous mobility and remote guidance as digital-twin/teleoperation research under manufacturer safeguards, never as remote-driving functionality in this release. Exoskeleton integration is limited to utilisation research until a device-specific validation plan exists. Tourism OTA means online travel agency/inventory demand, not over-the-air firmware updates. Candidate extensions include digital twins for real estate and smart cities, predictive agriculture, supply-chain resilience, advanced manufacturing and renewable storage. No claim of market uniqueness without independent competitive research. Prioritize reusable data contracts, deployment validation and attributable customer value, not the number of sectors.

## Frontier Reliability qualification layer (2027-01-01)

The [selective forecasting experiment](FRONTIER-RELIABILITY.md) extends the research program to civil-drone battery proxies, simulated mobility sensor delivery, avatar media quality, exoskeleton bench telemetry and fictional cohort biomarker indices. It is a distinct synthetic data-quality benchmark, not a new product line, commercial activation or autonomous/clinical controller. See the fixed evidence JSON and tests; the existing predictive model and customer safety gates remain in place.
