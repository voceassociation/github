# VOCE Compute · Intelligence API · Open Benchmark

Pilot v0.1.0. Three layers, one evidence policy. Public data only. No paid cloud jobs are enabled.

## Compute
Read provider inventory at /api/v1/compute. Existing hardware results are linked to historical CI receipts; an access check or a price is not execution. CPU MaxCut/QAOA uses the existing SDK. GPU execution depends on the operator's configured local worker. The public API never submits QPU jobs. Existing provider workflows remain isolated and unchanged.

## Intelligence API
Public GET /api/v1/intelligence describes the API. Public research citations remain at /mcp.
Run Node 22 locally from the repository root, with a strong operator-generated VOCE_API_TOKEN in the environment: node services/voce-platform/server.mjs.
The service binds only to 127.0.0.1:8788. POST /v1/compute accepts {dataClass:"synthetic",vertices:2,edges:[[0,1]]}; POST /v1/inference accepts {dataClass:"synthetic",kind:"general",prompt:"Return only 16 for 7+9."}. Both require Authorization: Bearer YOUR_TOKEN and Content-Type: application/json. Configure the existing operator-owned model workers as described in docs/voce-agent-router.md. No external client may specify arbitrary provider URLs, keys or spending. Outputs include input/output hashes and elapsed time. No persistent job storage or production SLA. Do not expose the loopback API without a separate security review, TLS, tenant authentication, quotas and cost controls.

## Open Benchmark
Public GET /api/v1/open-benchmark provides historical, sourced two-qubit counts. Ranking only by measured even-parity fraction; no claim of fidelity, advantage or general performance. Run node services/voce-platform/benchmark.mjs for local model regressions on explicitly configured workers. No auto-publication of local responses. Model/agent/GPU trials need matched protocols, pinned versions, independent ground truth, failures, cost and latency data. A future benchmark must use held-out tasks and repeated trials, publish exact methodology, and avoid pooling incompatible tracks. ARGOS must review independently; do not claim certification until a dated audit is recorded.

## Reproduce
node --test services/voce-platform/platform.test.mjs
The API test uses a fixture model, not live inference. The evidence JSON holds historical provider observations, not today's price or availability. Unknown monetary cost/latency is null. No corpus rights transferred. Contact contact@voce.life for a scoped research pilot.

## Explicit multi-provider operator mode (development candidate)
The separate opt-in inventory at the operator-defined VOCE_PROVIDER_INVENTORY_FILE path must identify already authorised local or tunnel workers. It is never accepted from client requests. No inventory means no multi-provider worker is available, not a default paid or external fallback. See [multi-provider contract](../../docs/VOCE-MULTIPROVIDER-EVALUATION.md). Authenticated, loopback-only POST /v1/provider-status with {"dataClass":"synthetic"} performs discovery only. POST /v1/provider-inference accepts {"dataClass":"synthetic","kind":"research","languages":["en"],"prompt":"Return only 19."}. Optional backend filters the declared backend. The operator must attest rights and no extra cost; before each attempt the model must advertise the configured alias, after inference the exact alias must be returned. At most two attempts, no external destinations, data-classification declaration required (not automatic data scanning). Receipt identifies observed alias and operator-declared fields, not proof of upstream identity. No public endpoint, vendor access or production release is implied. Maintain the existing token and loopback-only service; do not expose it externally. Benchmark tests are imported in the existing platform.test.mjs entry point.
