# VOCE MCP Edge Predictive Intelligence — 2026-12-31

Research isolated from production. No changes to main Worker, dedicated Worker, DNS/TLS settings, public rankings, billing, or automated deployment.

## Evidence
- Matching public index: SHA256 e748d964642c97fc8fa1edae4d738915cbd65a63ada0c9818d689e03ecd6c4b4, 1,981 records, 2,274,562 bytes.
- V7/V8 exact status, headers, body comparison: 1,981 fetch successes, 228 search queries, 2,209 pairs. Node 24.24.0; full actual public corpus served by local ASSETS fixture; shard/projection fixtures return 404, so this explicitly tests fallback, not Cloudflare binding availability or workerd.
- Eight two-request live initialize experiments: 16/16 status 200, second request reused connection 8/8, median total 30.37 ms on reused connection. Fresh process median 2,726.12 ms, but all samples traversed the execution environment's loopback proxy; exclude from global HTTPS/TLS estimates, regional evidence and model training. No claim of cold target or ranking improvement.
- Existing aggregate MCP evidence (PR #209, 30 Dec, 3 US-edge trials, 24 heldout origins each): adaptive MAE 11.42 ms, persistence 14.97 ms, relative reduction 23.7%; best simple 11.43 ms (retrospective per-series best, not deployable choice). Adaptive beat best simple in 2/3 trials, not universally. Forecast errors, not actual transport latency.
- Raw time series unavailable in queried GitHub Actions artifacts; aggregate MAE cannot be used as timestamps or fabricated raw data.

## Novel control plane
IBM Granite TTM (official SDK granite-tsfm / tsfm_public, local CPU) is an optional challenger alongside last-value, median-8 and EMA-8. Every prediction uses preceding history only. Four additive stages (DNS, TCP, TLS, post-handshake response) predict one next regular measurement; compare methods on same origins, select by rolling past median absolute error, calculate an empirical one-sided residual upper limit and flag 65 ms risk. The dominant predicted stage is an investigation lead, not causal proof. No new request-path inference or traffic changes. The upper limit is empirically evaluated, not a guaranteed 90% probability under drift.

Chinese reference patterns: Alibaba Cloud Network Intelligence Service independent probes and ESA smart routing; original implementation is recommendation-only and does not subscribe to smart routing. Existing Time-MoE and THUML Timer evidence remains separate. IBM reference: https://research.ibm.com/publications/tiny-time-mixers-ttms-fast-pre-trained-models-for-enhanced-zerofew-shot-forecasting-of-multivariate-time-series--1 and https://huggingface.co/ibm-granite/granite-timeseries-ttm-r2 ; https://www.alibabacloud.com/help/en/nis/user-guide/cloud-network-mutual-access-performance-observation ; https://www.alibabacloud.com/help/en/edge-security-acceleration/esa/user-guide/get-started-with-traffic

## Reproduce
From a directory containing the V7/V8 source folders, place corpus-parity.mjs in predictive-edge/ and pass path to the verified public index:
`node predictive-edge/corpus-parity.mjs path/to/mcp-public-index.json`
Offline tests: `python -m unittest -v test_edge_forecast.py` (7 passed, synthetic fixtures and mock IBM callable only; no model performance claim).
Input CSV columns: probe,region,edge,protocol,mode,vantage_receipt,timestamp,status,proxy_used,connections,dns_ms,tcp_ms,tls_ms,ttfb_ms. Timings are cumulative curl-like elapsed values in milliseconds; mode=cold, connections=1, proxy_used=0, status=200. Vantage receipt must be independently verified by the operator; this script only checks nonempty metadata and homogeneous identity. Cadence >=60 s, 608 contiguous observations for each independent key (512 context/64 calibration/32 evaluation). No interpolation or fake locations. The earlier 2-second series does not meet IBM minute-scale support and is not fed to this model.
`python edge_forecast.py trace.csv --cadence 60`
Optional: prepare on approved free CPU host with IBM-documented granite-tsfm==0.2.27 and its locked compatible dependencies, obtain licensed 512-96-r2 checkpoint, pin exact upstream revision and independently verified SHA256 for config.json and model.safetensors in a JSON manifest. Then:
`python edge_forecast.py trace.csv --cadence 60 --ibm-model-dir /local/checkpoint --ibm-manifest /local/trusted-digests.json`
The runtime is offline-only without IBM credentials or cloud inference. IBM SDK/torch not installed here; registry installation did not return a matching distribution; actual IBM model execution remains unverified. No spend or new paid service. Do not activate adaptive control until the actual model is benchmarked on clean independent Asia/GCC traces; compare latency, precision/recall and baseline error. A forecast does not itself decrease network RTT. Use verified workerd preview and paired independent cold HTTPS measurements before V8 deploy.
