# VOCE Agent Router — prototype
Status: offline routing prototype; no production deployment, model integration, training or benchmark superiority claimed.

The router selects from explicitly enabled, allowlisted providers by task class, priority and declared per-attempt cost cap. Default budget is zero, failure caps are conservatively reserved, and responses carry provider/model and attempt latency. A local OpenAI-compatible adapter targets only loopback (e.g. a locally installed compatible model server); there is no automatic cloud connection, download or billing. The caller must enforce the declared cap at the provider and verify billing independently. Zero API cost does not mean zero total cost.

Run synthetic checks: node tests/voce_agent_router.mjs
The tests use fake adapters only; they do not prove model quality or inference throughput. For a real pilot, install a licensed, reviewed model and local server separately, configure the exact model identifier and explicit provider allowlist. No medical or private data; classification is caller-declared, not automatic DLP. Local adapter still requires integration testing on the target host. No external actions, tenant isolation, SLA or commercial API are available yet.

Next gates: retrieve Kaggle evidence JSON with GPU name/VRAM, timing and training status; run pinned local models on actual hardware; evaluate blinded holdout tasks, citation support, measured latency and complete costs versus Mistral on equal conditions; then consider authenticated multi-tenant API and licensing. Do not publish unsupported superiority claims. Preserve VOCE's existing visual identity.
