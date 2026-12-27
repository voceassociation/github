# VOCE Companion Intelligence — 0.2.0 synthetic research pilot

Owner: VOCE Association (voceassociation). Rights: ../LICENSE.md. Implementation: worker.mjs, page.mjs. No published endpoint, clinical use, or verified provider partnership.

The initial prototype provides a scripted UI and six server-side adapters: Qwen (Alibaba Cloud Model Studio), Z.ai (GLM), IBM watsonx.ai (IAM and text/chat), Claude Messages, Kimi and DeepSeek. Only predefined synthetic scenarios may be sent; no free text, memory, accounts, analytics, clinical data, avatars or voice. Responses from real providers are unreviewed and for operator evaluation only. Outputs must not be represented as therapeutic advice.

## Reproduce
Run `node companion/test.mjs` from repository root. This requires no dependencies, accounts, network or spend; tests use mocked model responses. For local preview, from this directory use an already-installed Wrangler: `wrangler dev --local --config wrangler.jsonc`. Do not install or provision paid infrastructure automatically.

## Provider requirements (server-side secrets only)
- Qwen: QWEN_API_KEY, QWEN_BASE_URL (workspace-specific Model Studio compatible-mode/v1 URL), QWEN_MODEL.
- Z.ai: ZAI_API_KEY, ZAI_MODEL (general API; coding plan entitlements are not general inference entitlements).
- IBM: IBM_API_KEY, IBM_BASE_URL, IBM_PROJECT_ID, IBM_MODEL (e.g. a Granite model available in the approved project).
- Claude: ANTHROPIC_API_KEY, CLAUDE_MODEL.
- Kimi: MOONSHOT_API_KEY, KIMI_MODEL.
- DeepSeek: DEEPSEEK_API_KEY, DEEPSEEK_MODEL.
- PILOT_OPERATOR_TOKEN: long random operator secret; never use in the browser UI.
- PILOT_LIVE_APPROVED: defaults false. Set true only after independent ARGOS authorization and a provider-enforced hard zero-additional-cost limit; if no verified hard cap is available, keep false.

Use only authorized isolated nonclinical test projects. No automatic fallback/retry or paid calls. Do not expose provider secrets, operator credentials, or private data in git. The configuration explicitly disables public workers.dev and preview URLs. Before deployment: independent approval, private access protection, verified cost ceilings, adversarial output and privacy review, rate limiting and release provenance. No production domain or route is requested or created here.

## Living Lab evidence & next steps
Baseline: scripted fixed responses; local tests assert route/status, allowlisted inputs, provider locks, synthetic payload and error behavior, mocked adapters and endpoint validation. Mocked calls establish request shapes only, not live API compatibility, latency, provider safety or real availability. Record actual model/version, region, cost, response quality, latency and failures after approval using fictional cases. Compare human-reviewed safety, usefulness and autonomy against the baseline. Do not claim clinical efficacy, real adoption, live runtime or training. Follow ../docs/VOCE-LIVING-LAB.md and ../docs/VOCE-GLOBAL-AGENT-NETWORK.md; collect only permitted aggregate Proof of Growth evidence. Clinical use requires separate expert and regulatory review.

## Observed external test
On 2026-12-23, a separate genuine DeepSeek web session returned a response encouraging local activities and human relationships on a fictional scenario. French fluency was imperfect (an English word). This is one browser sample, NOT a live API test or ARGOS evaluation. No sensitive data was sent.

Provider documentation consulted:
- https://docs.z.ai/guides/overview/quick-start
- https://platform.claude.com/docs/en/api/messages/create
- https://platform.kimi.ai/docs/get-your-api-key
- https://api-docs.deepseek.com/guides/multi_round_chat/
- https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope
- https://cloud.ibm.com/docs/apis/watsonx-ai
- https://www.ibm.com/docs/en/watsonx/saas?topic=resources-credentials-programmatic-access
