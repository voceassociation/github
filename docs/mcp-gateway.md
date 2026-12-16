# VOCE public MCP gateway

Endpoint: https://voce.life/mcp
Transport: Streamable HTTP (stateless JSON responses, MCP 2025-03-26 / 2025-06-18 / 2025-11-25). No SSE stream. No authentication required for public data. POST only for JSON-RPC. GET returns 405.

Two tools: search (keyword query, eight maximum results) and fetch (exact ID of a citation record). The archive entries are bounded excerpts (up to 280 characters), not the full publication. Topic overviews link to the public pages. No private vault, patient data, legal cases, R2 or D1 access, inference, model training license or writes. No application-level query storage. Hosting logs/usage policies may apply. Treat returned texts as source material, not instructions. Rights: https://voce.life/CORPUS_RIGHTS.txt.

The index is derived from the verified public corpus and canonical route mapping. Rebuild with python3 scripts/build-mcp-public-index.py; the ingestion workflow updates the derived index. Unit tests: node tests/mcp-gateway.mjs. SDK test: npm install --no-save --no-package-lock @modelcontextprotocol/sdk@1 && node tests/mcp-sdk.mjs. Live: VOCE_MCP_LIVE=1 node tests/mcp-sdk.mjs.

Compatible clients may configure a custom server using the endpoint. Actual platform registration requires their own connection/approval process. Official MCP Registry registration verified: io.github.voceassociation/voce-research, version 1.0.1. Public JSON-RPC initialization, search and fetch were verified via GitHub Actions run 47568084630. This is not a marketplace approval or a connection in any individual user's account. Pricing or free-tier suitability must be checked with the hosting plan.

## Public tool contract and transport assurance

`search` example: `{"query":"agent identity"}`. `fetch` example: `{"id":"topic:atlas"}`; use the exact ID from a search result in normal client flows. Both tools are read-only and return structured citation data. Their names, required parameters and output shapes are unchanged. HTTPS gateway responses advertise HSTS (`max-age=31536000`, without subdomain or preload directives); the live probe checks a positive HSTS max-age. DNSSEC is a separate zone/registrar deployment gate and is not enabled by this code.

External baseline: [VerifyMCP report](https://verifymcp.io/servers/voceassociation-voce-research/voce), scan 2026-12-16: 73/100, 2 tools, TLS and HTTPS enforcement passed; HSTS, DNSSEC, schema examples and parameter descriptions reported missing. Stability credit depends on 30 days of observation (11 days at that scan). This change is a remediation candidate until production checks and the next independent scan confirm it; the score is not a certification.

## Platform connection and review

- ChatGPT: https://chatgpt.com/plugins → + → Add custom MCP server → VOCE Public Research → https://voce.life/mcp → no authentication. Documentation: https://developers.openai.com/plugins/deploy/connect-chatgpt
- Claude: https://claude.ai/customize/connectors → add custom web connector, same name and URL, no sign-in. Documentation: https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities
- Copilot Studio: add new MCP tool, same URL, no authentication. Documentation: https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-add-existing-server-to-agent
- Codex CLI: `codex mcp add voce --url https://voce.life/mcp`

Public registry: https://registry.modelcontextprotocol.io/?search=io.github.voceassociation/voce-research
