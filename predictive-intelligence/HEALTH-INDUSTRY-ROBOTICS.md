# VOCE Health Industry Robotics — Phase 1

Internal VOCE reference pilot; tracked through issue #61. Reuses the existing MCP, predictive stack and Quantum SDK; no new registry, robot controller, secret or service identity.

| Track | Synthetic forecasting task | Quantum reference |
|---|---|---|
| Health operations | Aggregate hospital workload | Hypothetical shared-resource conflict graph |
| Industrial maintenance | Equipment signal with trend and shift | Hypothetical maintenance-window conflict graph |
| Robotics logistics | Aggregate throughput signal with shift | Hypothetical shared-resource conflict graph |

The forecast and MaxCut references exercise two distinct components; they do not perform end-to-end scheduling or robot control. No personal data, real equipment telemetry, medical diagnosis, treatment, actuator commands, or autonomous control.

## Run offline now

From repository root, with Python 3 and Node:

```sh
python3 predictive-intelligence/health_industry_robotics.py
python3 -m unittest discover -s predictive-intelligence -p 'test_health_industry_robotics.py' -v
```

The standard offline CI runs the tests with no checkpoint download or provider calls. The classical baseline evaluates three independent fixed-seed synthetic signals, with 24 held-out one-step observations after calibration per signal. The SDK evaluates three bounded four-vertex graphs by ideal state-vector simulation, compared with exact classical MaxCut. These are component smoke tests only.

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
