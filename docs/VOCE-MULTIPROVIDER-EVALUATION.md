# VOCE Intelligence — multi-provider evidence gate

Development candidate, 27 December 2026. This adds an opt-in local extension to the existing Open Benchmark and uses the existing `routeTask` and `localAdapter`. It is not a production deployment, vendor partnership, clinical tool, ranking or proof of active agents. ARGOS HOLD and the frozen main remain untouched.

## Technology lanes and evidence

| Lane | Upstream and role | Evidence / activation boundary |
|---|---|---|
| IBM | [Granite 3.3 2B Instruct](https://huggingface.co/ibm-granite/granite-3.3-2b-instruct), compact research and engineering reference | [Historical regional CPU run](https://github.com/voceassociation/github/actions/runs/47677064464); no current worker receipt implied. |
| Qwen | [Qwen3 8B](https://huggingface.co/Qwen/Qwen3-8B), multilingual and coding reference | [Historical bilingual CPU run](https://github.com/voceassociation/github/actions/runs/47640660950); preserve [Qwen integration PR 197](https://github.com/voceassociation/github/pull/197). |
| Mistral | [Ministral 3 8B Instruct](https://huggingface.co/mistralai/Ministral-3-8B-Instruct-2512), mandatory named reference | Same historical bilingual run. If no measured response on a case, withhold its comparative reference. |
| Tencent | [Hunyuan A13B Instruct](https://huggingface.co/tencent/Hunyuan-A13B-Instruct), candidate for multilingual engineering | [Specific license](https://huggingface.co/tencent/Hunyuan-A13B-Instruct/blob/main/LICENSE) has territorial limitations, including EU/UK/South Korea. Do not download, serve, or route until operator has legally applicable rights and verified hardware/free allocation. Candidate only. |
| India: Sarvam | [Sarvam 30B](https://huggingface.co/sarvamai/sarvam-30b), candidate instruction model for Indic languages | Requires a compatible, authorised existing runtime, exact revision, and budget verification. Do not install remote code or acquire compute automatically. |
| India: AI4Bharat | [IndicTrans2](https://github.com/AI4Bharat/IndicTrans2) covers 22 scheduled Indian languages; [IndicXlit](https://github.com/AI4Bharat/IndicXlit) is a separate transliteration tool | Translation and transliteration are specialist lanes, not chat-completion models. Use the existing regional evaluation paths; separate human semantic checks and task-specific metrics. |
| MGX / MetaGPT X | [MetaGPT framework](https://github.com/FoundationAgents/MetaGPT), role-based engineering workflow reference | Split planning, implementation, test and independent acceptance; no claimed MGX hosted access. Do not invoke hosted MGX or install its agent runtime automatically. |
| MGX / Abu Dhabi | [Investment strategy](https://www.mgx.ae/investment-strategy), strategic ecosystem reference only | Not an inference backend; no funding solicitation, partnership or runtime attribution. |

## Test contract

Hypothesis: an explicit local model allowlist, exact alias check before/after inference and structured per-case output receipts distinguish a usable worker response from an unavailable or substituted alias, without creating a paid API path. Baseline: existing `services/voce-platform/benchmark.mjs`, which already uses local models but does not require the completion response alias. This extension preserves its CLI and existing router defaults.

Only five fixed synthetic source-correction fixtures are used: English (two), French, Simplified Chinese and Hindi. Identical prompts, one attempt per case, zero declared API allowance, max 512 tokens, temperature zero. No access to real customer/patient data. The model receives only the prompt, not the scoring key. `--status` does not POST. `--run` requires an inventory path, with at most ten unique loopback ports and explicit operator confirmations of existing authorised local/tunnel runtime, zero additional cost, and rights for its region. Both model listing and response must report the exact declared alias. Invalid or partially authorised inventory is rejected in full before any network request. No arbitrary endpoints, secrets, network downloads, account creation, remote shell or auto-publication. A loopback tunnel can still conceal an upstream cost: the confirmation is a prerequisite, not proof of billing.

Inventory fields (example intentionally not executable until replaced): `id`, `family` (ibm/qwen/mistral/tencent/sarvam/zai/kimi), `model` (served alias), `revision` (actual 40-hex commit or 64-hex artifact digest), `port` (existing authorised loopback port), `backend` (cpu/cuda/rocm/metal), `languages` (en/fr/zh/hi), `zeroAdditionalCostConfirmed`, `rightsAndRegionConfirmed`, `localOrAuthorizedTunnel`. The last three must be true only after the operator checks them. Use one unique ID and port per worker. Do not put keys or confidential addresses in this inventory; keep the inventory and receipts private until independently reviewed. Backend/revision are declared, not attested by the server. MGX and AI4Bharat not admitted as chat workers. Z.ai and Kimi are optional declared local/tunnel candidate families only: no download, provider call, model identity or free quota is assumed. The same rights, region, exact alias and zero-additional-cost gates apply. Loopback JSON responses are bounded at 256 KiB; research fixtures are never sent to a coding-only worker.

```
node --test services/voce-platform/provider-benchmark.test.mjs
node services/voce-platform/provider-benchmark.mjs --status /path/to/authorised-workers.json
node services/voce-platform/provider-benchmark.mjs --run /path/to/authorised-workers.json > provider-receipt.json
```

Results distinguish not listed, listed only, response observed, response failed, incorrect answer, and unsupported/undeclared language. A failed request is not a wrong answer; an undeclared case is not a zero score. Receipts contain fixture digest, input/output digests, exact reported alias check, attempted latency and status, not raw model responses. A model listing or echoed alias does not authenticate upstream model weights, model provider, hardware, cost, external adoption or independent ARGOS review. No aggregate global rank is computed. A named Mistral response must be observed on each case before a Mistral comparison is interpreted; comparable hardware and configuration still require verification.

## Engineering handoff (MGX-style roles, no fictitious delegation)

1. Planner: select the task and baseline, identify legal/cost constraints and exact revisions.
2. Implementer: use existing local adapters; keep provider-specific licences, capabilities and data classification distinct.
3. Test operator: run the fixed fixtures; then use held-out, independently scored multilingual tasks with identical budgets; snapshot model weight digests, hardware and actual cost receipts outside the public repository.
4. ARGOS: independently inspect code and exact evidence before any activation or promotion. Only then may the coordinator extend the existing authorised worker registry or propose a release. The seven Featured, open SDK PRs and current main are out of scope.

## Initial verification

Local Node fixture tests check loopback model discovery, pre/post alias refusal, no prompt on unlisted workers, absent response identifier, HTTP failure, wrong vs unavailable answer, empty inventory, and cost/rights guardrails. These tests exercise routing logic with synthetic HTTP responses, not any named vendor's model. Existing router offline tests run alongside them. No live vendor response was observed in this session; default Mistral and Qwen loopback discovery returned `model_listed=false` and no authorised worker inventory was available. No new deployment, registry publication, spending or production change.

Future experiment: when the already provisioned zero-cost runtime is accessible, execute one matched trial per eligible family with pinned weights, then use blinded holdout sets and repetitions. Add a separate AI4Bharat translation evaluation with bilingual human review (meaning, names, numbers and omissions). Do not claim model superiority or translation quality from the five smoke fixtures.

## Operator integration — development candidate
The extension now also connects to the existing authenticated VOCE Intelligence loopback server via POST /v1/provider-status (synthetic discovery only) and POST /v1/provider-inference (explicit public/synthetic task, declared languages, optional backend). The separate operator-only VOCE_PROVIDER_INVENTORY_FILE accepts the existing fields and an optional `kinds` array (research, general, coding; research default). Inventory order sets priority, selection filters all requested languages/kind/backend, preflight checks occur per attempt and actual inference is capped to two attempts with zero declared API budget; an empty inventory returns unavailable. The new routes do not change public endpoints or existing inference defaults. A successful alias check remains only an unverified upstream attribution. Authenticated clients must supply their current token and correctly classify data; do not send private content. No hosted endpoint, credentials, downloads, costs, publication or automatic rollout. All new multi-provider fixture and operator tests are included in the existing platform test runner; actual live model tests remain outstanding. See platform README for the local command and routes. ARGOS must review the new exact SHA before any production use.
