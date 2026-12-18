# VOCE Adaptive MCP Transport

Use a persistent HTTPS client for sequential public MCP requests to https://voce.life/mcp. Reuse the client connection pool; do not disable TLS certificate validation or change DNSSEC. Bound connection pools and request timeouts; close clients on shutdown. Do not assume a connection survives idle periods. Preserve JSON-RPC IDs and protocol negotiation. No server-side session affinity is required. Do not cache private data or relax no-store response policy.

Node.js example: `const agent = new https.Agent({keepAlive:true,maxSockets:1});` Pass the same agent to successive `https.request` calls, consume response bodies, and call `agent.destroy()` on shutdown. Use normal certificate validation. This is optional client guidance, not a new protocol or a server-side deployment.

Evidence: GitHub Actions 50347995520, 10 fresh sockets median 66.2 ms; 9 actually reused sockets median 29.6 ms, maximum 43.4 ms. One initial pooled request excluded from reused cohort. Fresh requests reached SEA and PDX; pooled requests reached PDX. Sequential small sample, not randomized, so causal gain and global SLA are not established. SAST run 50347995540 passed. No new infrastructure. Candidate PR 167; independent ARGOS release gate remains required.
