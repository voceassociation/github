# VOCE Public Research regional pilot

Self-contained, read-only replica of dedicated MCP worker version 13. No model credentials, inference calls, cookies, storage or upstream HTTP requests are required by the server. TLS terminates at the hosting platform. Use an isolated free Docker service with HTTPS, public POST support, request limits and no billable overage. A free tier can sleep and does not prove physical placement.

Stage from the repository root in a clean directory. The corpus is already versioned under data/. The server refuses mismatched snapshots. Rebuild the index and generated response tables together on upgrades.

```sh
stage=$(mktemp -d)
cp integrations/mcp-regional/*.mjs integrations/mcp-regional/Dockerfile "$stage/"
cp data/mcp-public-index.json "$stage/index.json"
(cd "$stage" && node verify.mjs) && docker build -t voce-mcp-regional:v13 "$stage"
```

Run with Node 24. The container uses PORT (default 7860). Probe /healthz, then verify HTTPS POST /mcp initialize, tools/list, search and fetch from each network. HEAD only checks transport. Never proxy requests through the canonical host to reach a replica.

For native Node clients, import select from select.mjs. Pass a static list of verified, VOCE-controlled HTTPS endpoints for the territory. Run once before a session, off the path of user requests. Up to three synthetic initialize requests per endpoint open separate connections. Stop on the first failure because only three valid replies qualify. Each score includes samples with HTTP status, edge suffix when supplied, elapsed time to headers and full response in milliseconds, and protocol validity. Optional socket timestamps are cumulative from probe start, can reflect a proxy, and stay absent when unobserved. Do not infer client country from the edge or claim cold DNS or a cold server. DNS cache state is unknown. Choose the lowest successful median with a 5 ms preference for the canonical endpoint. Null means no healthy endpoint. Pin the URL until the session ends. Never replay user calls or forward credentials across hosts. Leave the list empty until the operator verifies jurisdiction, regional latency, privacy and cost. Disable regional routing by using the canonical URL directly.

No public DNS change, registry update, deployment trigger, or traffic switch is included.
