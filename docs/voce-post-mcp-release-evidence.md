# VOCE Post-MCP — release evidence, 2026-12-19

Candidate PR #171: f94621e0cd2028d070ae3f08d2c10479c3813039.
Base: d7a5be47cb9424c27e443e773205d1ead2e52e3c.
This is an evidence inventory, not ARGOS approval.

| Evidence | Run | Scope |
|---|---|---|
| MCP regression | 50516746333 | PASS |
| CodeQL | 50516746569 | PASS, zero reported findings JS/Python |
| Integrated lookup | 50516764205 | first match, missing ID, replacement snapshot PASS; synthetic microbenchmark |
| Qwen / Granite | 50513532717 / 50513475611 | Qwen dedup removal rejected on semantics; Granite output rejected by validator; older candidate |
| Predictive live | 50517545187 | 80 public probes, 40 holdout; EMA MAE 4.467ms, adaptive 4.617ms, persistence 5.572ms |
| Incident pilot | 50517880226 | one real threshold exceedance missed; synthetic burst forecast 0/6, concurrent residual detection 6/6 |
| Threshold plumbing | 50518484921 | pending; same-threshold labels are not independent anomaly validation |

## Post-MCP architecture
MCP remains public stateless discovery. A separate authenticated orchestration plane may select CPU, GPU or QPU based on capability, data classification, measured performance, cost and provider availability. Predictive telemetry is advisory only. No automatic clinical decisions or provider activation. CPU is default for deterministic and small inference tasks. GPU requires demonstrated workload benefit and verified budget. QPU requires suitable circuit, simulator reference, physical backend receipt, and verified budget. No new spend or patient data. Fail closed when capability, cost or authorization is unknown. Preserve existing provider adapters; no claim of physical execution from this inventory.

## Release blockers
Predictive workflows are on a separate audit branch, not integrated into production. Independent ARGOS review and signature for exact release scope, branch protection, external ranking, cost evidence, regional latency, provider-specific physical execution evidence and rollback verification remain open. Do not merge or deploy on this document alone.
