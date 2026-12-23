# VOCE Digital Human integration pilot — 2026-12-23

**ARGOS HOLD.** No production release, provider activation, spend, health data, or clinical use. All provider tests are synthetic/mocked. Site prototype is separate and owner-only.

| Technology | Role | Evidence / status |
|---|---|---|
| Qwen Omni Realtime | WebRTC signalling, future audio interaction | `realtime.mjs`, 11 mock/negative tests; no provider request |
| Tencent MuseTalk | Lip sync | Candidate, GPU and checkpoint/asset licences must be reviewed |
| LiveTalking | Real-time avatar transport | Candidate: confirm pinned upstream API and license before adapter |
| DUIX | Mobile avatar | Candidate: iOS/Android SDK, licensing and device tests |
| Seedance | Asynchronous clips | Candidate; quota, price, rights and regional API access not verified |
| Tencent AIGC Live, Baidu Xiling, Alibaba IMS, Huawei MetaStudio | Managed digital humans | Commercial API/region/license evaluation |
| Baozun, JD ChatRhino | Live-commerce services | Commercial partnership evaluation, not an installed engine |
| iFlytek Spark | Educational content | Evaluation, not installed |
| Z.ai, Qwen, IBM, Claude, Kimi, DeepSeek | Text routing | Existing mock-tested adapters; not connected to live credentials |

Qwen official WebRTC docs: https://www.alibabacloud.com/help/en/model-studio/qwen-omni-realtime-webrtc
Reference implementation: fixed Singapore host pattern, SDP-only request, bounded bodies, server-side API key, no redirects, no retries, timeout, fail-closed operator lock. Do not enable via flags alone. Before any release: independent approval, upstream hard spend cap verified, short-lived single-use authorization, rate/concurrency limits, session duration cap and termination, trusted client, session.updated acknowledgement before audio attachment, synthetic test data, independent evidence of successful media exchange, region/privacy and rights review. No clinical assistant or real patient data.

Run `node --test companion/realtime.test.mjs companion/test.mjs`. Local private site provides canvas animation and an explicit WebRTC loopback test (not an avatar model). The cloud browser preview did not decode frames; no successful real-time media claim.
