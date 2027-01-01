---
pretty_name: VOCE Predictive Pulse Benchmark
task_categories:
- time-series-forecasting
language:
- en
- fr
- it
- zh
- ar
- es
tags:
- benchmark
- time-series
- observability
- mcp
- model-evaluation
- forecasting
size_categories:
- n<1K
configs:
- config_name: default
  data_files:
  - split: test
    path: benchmark.csv
---
# VOCE Predictive Pulse Benchmark (30 December 2026)

An audit-friendly aggregate evidence release from [VOCE Association](https://voce.life) for operational latency forecasting. **42 rows**: seven methods × two public services × three completed benchmark runs. These are summary metrics from real probes, not 42 raw time-series samples.

- 768 actual observations, 384 actual model calls, 144 held-out origins.
- Two public endpoints per run, 128 contiguous timed slots each; 2-second nominal cadence; minimum 96 context points, 8 initial calibration origins, 24 held-out origins per completed series.
- Models: [Time-MoE 50M](https://huggingface.co/Maple728/TimeMoE-50M), [THUML Timer base 84M](https://huggingface.co/thuml/timer-base-84m). Upstream weights are not included. Exact versions in evidence.json.
- References: persistence, rolling median-3, median-8, EMA-8. VOCE's adaptive policy uses past errors only. Model calls counted only for actual foundation-model inference.
- Adaptive policy beat persistence 6/6, and the strongest simple method 4/6. On the merged main run, adaptive MAE was 14.55 ms (web) and 8.82 ms (MCP), versus 24.08 and 12.42 ms persistence. These are forecast errors, not endpoint response times.

## Files
- `benchmark.csv`: aggregate rows by run, service and method. Each row identifies the exact commit, run, job, observed edge codes and original dataset digest, with MAE/RMSE in milliseconds. Empty cells mean not applicable, not zero.
- `evidence.json`: selected original report objects (aggregate results) and exact upstream checkpoint revisions.
- The original run logs and code are linked; the raw timed series are not included. A digest identifies the source, not a reconstruction of raw data.
- [Interactive multilingual evidence explorer](https://huggingface.co/spaces/Voceassociation/voce-predictive-intelligence) · [Source PR and independent review](https://github.com/voceassociation/github/pull/209) · [Pinned implementation](https://github.com/voceassociation/github/tree/f31e42619bc36ba89212a9db04128d5b2b7ea001/predictive-intelligence)

## Limitations and rights
Three brief runs; single runner per run and US edge codes only, not geographic coverage, a general model ranking, SLA, commercial offering, or clinical/financial tool. No customer/private data. No inference service or trained VOCE model is advertised. Cite VOCE Association and original run provenance when reusing factual benchmark results. Publication of facts does not grant a license to unrelated VOCE materials; upstream models are subject to their own licenses (Apache-2.0 on the cited cards).

## International summary
FR : benchmark agrégé reproductible de latence pour web et MCP ; validation Asie/GCC à compléter.
IT : confronto riproducibile della latenza web e MCP; Asia e Golfo non ancora convalidati.
中文：真实网站与 MCP 延迟的汇总预测评估；亚洲和海湾地区尚未验证。
العربية: تقييم مجمع قابل للتكرار لتنبؤ زمن استجابة الموقع وMCP؛ لم تُتحقق بعد النتائج من آسيا والخليج.
ES: evaluación agregada reproducible de latencia web y MCP; Asia y el Golfo aún no están validados.

## Citation
VOCE Association (2026), *VOCE Predictive Pulse Benchmark*, source PR #209, 30 Dec 2026. Cite the individual workflow run and dataset digest for a specific result.
