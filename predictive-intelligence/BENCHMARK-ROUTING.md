# Benchmark linkage and CPU-only research mode

The existing scheduled Pulse/MCP research workflow continues to compare the reviewed local Chinese checkpoints and statistical baselines. It now attaches a machine-readable same-origin qualification to each completed series. No change to scheduling, endpoint probing, model downloads, Worker routes, publication, clinical/device decisions or release permissions.

## Reproducible low-cost path

Use an existing, authorized Pulse-format JSON report, not new probes:

```sh
python3 -S predictive-intelligence/pulse_forecast.py --baseline-only \
  --input /path/to/pulse-report.json --output /path/to/baseline-evidence.json
```

No optional dependencies, network calls or foundation-model weights. The existing full mode stays opt-in with `--models-dir` and `--reviewed-custom-code`; the two modes are mutually exclusive. Both compare the same one-step evaluation origins when data are identical. Reporting rejects malformed timing and excessive or nonfinite values and refuses insufficient contiguous data. A successful offline run is not a service availability guarantee or a claim that the input is authentic.

## Benchmark guard

For complete same-origin predictions, compare MAE and RMSE separately against the strongest of persistence, median-8, median-3 and EMA-8. A neural candidate must improve both metrics by at least 5% to qualify for another independent **shadow** replication. Partial or quarantined candidates do not qualify. This rule is a post-run qualification, not a causal chooser or authorization to deploy. `promotion_authorized` is always false. The existing adaptive selection logic is unchanged; no model call is added by the qualification.

The dated [evidence file](benchmark-routing-evidence-2027-01-01.json) reanalyses four successful archived GitHub runs, including [the Jan 1 scheduled CPU run](https://github.com/voceassociation/github/actions/runs/53148221087), eight service series and 192 evaluation origins. It is not a new foundation-model execution. The 5% exploratory rule was selected after observing the archive; validate it on future data, not this same sample. Seven of eight series recommend the simple reference; one supports another shadow experiment. In the latest scheduled run (128 inputs each, LAX only), median-8 MAE 9.408 web / 7.172 MCP versus Time-MoE 9.865 / 8.776 and Timer 10.094 / 9.240. These are prediction errors, not transport latency. Local measured model inference medians about 90 ms and 18 ms respectively exclude load time.

## International candidates: keep qualification and distribution distinct

- External [GIFT-Eval snapshot](https://huggingface.co/spaces/Salesforce/GIFT-Eval/tree/0e128720eab9dab9444bc00847e2f8a50b839430/results): recomputed 97 common configurations, geometric mean of model MASE / seasonal-naive MASE. Public submissions, not VOCE inference. TTM-R2 pre-trained submission marks test-data leakage; exclude it from recommendation. Alibaba Lingjiang2.0 is an API submission; no paid/provider call. IBM Granite PatchTST and FlowState, Google TimesFM 3, THUML Sundial and Timer-S1 are follow-up forecasting candidates subject to pinned weights, dependencies, licenses, free compute envelope and independent review.
- Qwen3-VL-2B and Tencent Penguin-VL-2B (separate from Hunyuan) are visual-understanding candidates; Baidu PaddleOCR is a specialized OCR candidate. Their public task results are not comparable to time-series MAE. No visual execution or autonomous control is implemented here. Begin isolated evaluation only with approved non-sensitive test material. No student decisions, individual health predictions, physical actuation or safety claims.
- ModelScope and Hugging Face are distribution channels, not forecasting models. The existing [VOCE public HF dataset](https://huggingface.co/datasets/Voceassociation/voce-predictive-pulse-benchmark) and [static explorer](https://huggingface.co/spaces/Voceassociation/voce-predictive-intelligence) remain the prior reviewed snapshot. No new distribution or ModelScope publication is claimed.

## Verification

```sh
python3 -m unittest discover -s predictive-intelligence -p 'test_*.py' -v
```

Existing offline CI discovers the new tests; no new paid service, runner or schedule. A successful next scheduled run will attach the new benchmark gate only after merge and ordinary independent approval/CI. Do not bypass repository protection or deploy directly to production.
