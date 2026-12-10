# Global agent bridge — operator guide

This development bridge loads the 80 canonical role IDs from docs/VOCE-GLOBAL-AGENT-REGISTRY.md and routes authorised public/synthetic text tasks to the existing local network. It is not a production endpoint or a tool-execution engine. It cannot publish, browse, train models, perform biomedical computations or access Business independently.

## Configure
Use VOCE_WORKERS_FILE as documented in docs/voce-multimodal-pilot.md. Set VOCE_ROLE_BINDINGS_FILE to a local JSON object mapping approved roles to existing worker IDs, task kind, owner, version, and optional language filters. Example only (not an authorised or verified configuration):
```json
{"V-031":{"owner":"research-operator","version":"1","kind":"research","providers":["ministral","qwen"]}}
```
The worker IDs must exist in the configured network and support the task and languages. By default all roles are unbound. Do not commit credentials, private endpoints or patient data. Use authorised local inference or existing approved SSH tunnels only. Zero API budget; infrastructure costs remain the operator's responsibility.

## Commands
```sh
node scripts/voce_global_network.mjs status
node scripts/voce_global_network.mjs probe V-031
node scripts/voce_global_network.mjs run V-031 task.json
node tests/voce_agent_router.mjs
```
A probe verifies only a synthetic text round-trip and exact token match. A configured role is not a deployed autonomous agent, and a transport probe does not certify its expertise. To claim operational connection, additionally verify role-specific capabilities, independent evaluation, permissions, evidence, and real execution. Tool, compute and regional channel adapters require separate implementation and approved access. Existing user-facing services are unchanged.

The CI fixture exercises all roles over a local mock HTTP server; this tests the wiring only. Never count the fixture as an external provider or claim specialist performance from it.
