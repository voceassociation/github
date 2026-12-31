# Local Chinese forecasting pilot

Time-MoE 50M and Tsinghua THUML Timer base 84M were executed with real weights on CPU on 30 December 2026. These are two univariate experimental adapters, not a public service, clinical model, or deployed client feature. Both upstream model cards report Apache-2.0:
- https://huggingface.co/Maple728/TimeMoE-50M and https://github.com/Time-MoE/Time-MoE
- https://huggingface.co/thuml/timer-base-84m (Timer base, not Timer-XL)

## Reproduce

The observed environment used Python 3.12.16, PyTorch 2.4.1+cpu, Transformers 4.40.1 and two CPU threads. The exact installed package versions are recorded in `requirements-cpu-pilot.lock.txt` for research reproducibility; this is a compatibility snapshot, not a current security recommendation or a hash-pinned package supply chain. Do not deploy these legacy dependencies publicly. The model snapshot lock pins exact revisions and SHA-256 for Python code, configs and safetensors. The local downloader does not run code. Create an isolated environment with reviewed dependencies and no sensitive files, and run:

```sh
python3 prepare_chinese_checkpoints.py --output /local/checkpoints
# After reviewing custom code, run in network-disabled isolation, without credentials:
HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 python3 run_chinese_benchmark.py --models-dir /local/checkpoints --reviewed-custom-code --scenario trend-seasonal
HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 python3 run_chinese_benchmark.py --models-dir /local/checkpoints --reviewed-custom-code --scenario regime-shift
```

The loader verifies file hashes before import, refuses unexpected model/code files and uses local safetensors only. Transformers executes custom Python; explicit opt-in is required. Initial pilot inspected imports, source patterns and generation behavior; this was not an exhaustive security audit. It used an isolated network namespace and a clean environment with no credentials, not a full filesystem sandbox. No private or patient data were used. No provider APIs were called, and no paid resources were added. Before wider use, complete independent code/dependency review and tenant isolation.

## Actual evidence

See `benchmark-evidence-2026-12-30.json`. Each scenario has 160 synthetic points, 32 one-step forecasts per model (8 calibration, 24 evaluation), computed from past observations only. The adaptive policy selects by past rolling mean absolute error; it quarantines invalid forecasts and produces empirical error bands. The scenario with a sudden shift shares the same synthetic base signal; it is not an independent dataset. Smaller MAE is better.

| Scenario | Time-MoE MAE | Timer MAE | Last-value MAE | Adaptive MAE | Seasonal naive MAE |
|---|---:|---:|---:|---:|---:|
| Trend + seasonality | 0.438 | 0.806 | 0.765 | 0.438 | 2.921 |
| Abrupt regime change | 1.565 | 3.506 | 1.265 | 1.461 | 10.921 |

Time-MoE was selected 24/24 in the first scenario and 11/24 in the shift scenario, with persistence selected the remaining 13. Median CPU inference was about 241–254ms for Time-MoE and 33–35ms for Timer; these exclude model loading and are not endpoint latency. Empirical coverage was 24/24 and 23/24, with wide intervals (mean widths 7.18 and 10.80). The adaptive method underperformed persistence on the shift scenario. This is a smoke test, not a benchmark of general superiority or calibrated statistical coverage. Real held-out datasets with provenance, contamination checks, multiple independent series and independent review are next; no production deployment or clinical use is approved by this evidence.

Regression tests: `python3 -m unittest discover -s predictive-intelligence -p 'test_*.py' -v` and `node --test predictive-intelligence/backtest.test.mjs` from repository root.


## Public operational evidence

Three subsequent real public web/MCP runs, including the merged-main execution, are available in the [public benchmark](PUBLIC-RELEASE.md) and [reviewed source PR #209](https://github.com/voceassociation/github/pull/209). Public aggregate publication and static explorer do not expose the legacy inference stack or create a publicly callable prediction service. The evidence is fixed to 30 Dec 2026; the daily research job is separate.
