# Regional replication protocol: VOCE Predictive Intelligence

Version 1, 2026-12-30. This is a **research protocol**, not a report of deployment or commercial availability. The initial evidence release covers three single-runner US-edge trials only.

## Objective

Verify whether the hybrid forecast policy is useful across independent network regimes, especially in Greater China/East Asia and the Gulf. The observable is endpoint latency of the existing public VOCE web and MCP services, not customer or personal information.

## Collection and execution

1. Obtain authorization for the network vantage and provider limits. Use only the existing public read-only web/MCP probes. Do not bypass regional restrictions or use proxies to simulate a location.
2. Record the runner country/region with independent supporting evidence (provider region or operator attestation), UTC times, exact source commit, probe version, latency unit, edge code and hardware/CPU threads. An edge code alone does not prove a runner country.
3. Use one bounded collection of 128 slots at 2-second cadence per endpoint. Preserve UTC timing and exclude gaps/failures rather than interpolating. Follow the existing [workflow](https://github.com/voceassociation/github/blob/f31e42619bc36ba89212a9db04128d5b2b7ea001/.github/workflows/voce-predictive-pulse.yml), including CPU-only isolated execution, verified weights, no secrets, no paid inference.
4. Require at least 96 contiguous context observations, 8 calibration origins and 16 held-out origins; the reference release used 24. Report missing observations and rejected series. Keep model locks, output/report sha256 and authorized evidence location. No private or customer data.
5. Compare persistence, median-3, median-8, EMA-8, Time-MoE and Timer with the adaptive policy on identical one-step origins. Use MAE/RMSE, coverage and interval width; report all failures, selection counts, CPU inference times and actual cost. Do not choose the test regime after seeing results.
6. Repeat on distinct days and independent vantage points. Do not count repeated measurements from one runner as independent regions. Publish an aggregate with provenance only after independent review; label pilot, region and number of origins.

## Acceptance gates

| Gate | Evidence |
|---|---|
| Region | Independent runner region receipt and observed edge; do not infer geography from edge alone |
| Data quality | Contiguous context, calibration and held-out origins; explicit gaps or failures |
| Fairness | Same origins, same horizon, all reference methods, pinned checkpoints |
| Robustness | Compare on each series; report wins against both persistence and best simple method, including losses |
| Viability | Cost and latency are separately measured; no public or automatic control action |
| Adoption | Public URL, source commit, verified external citation/download/independent repeat; never infer adoption from a listing |

Priority India/China/East Asia and UAE/Saudi Arabia/Oman/Qatar/Kuwait/Bahrain, then Europe, Africa and the Americas. Real access and operator authorization must be verified per location.

Contact: contact@voce.life. Public research feedback only; do not send raw personal information, credentials or private telemetry.
