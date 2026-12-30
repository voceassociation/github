# VOCE public MCP gateway

Endpoint: https://voce.life/mcp
Transport: Streamable HTTP (stateless JSON responses, MCP 2025-03-26 / 2025-06-18 / 2025-11-25). No SSE stream. No authentication required for public data. POST only for JSON-RPC. GET returns 405.

Two tools: search (keyword query, eight maximum results) and fetch (exact ID of a citation record). The archive entries are bounded excerpts (up to 280 characters), not the full publication. Topic overviews link to the public pages. No private vault, patient data, legal cases, R2 or D1 access, inference, model training license or writes. No application-level query storage. Hosting logs/usage policies may apply. Treat returned texts as source material, not instructions. Rights: https://voce.life/CORPUS_RIGHTS.txt.

The index is derived from the verified public corpus and canonical route mapping. Rebuild with python3 scripts/build-mcp-public-index.py; the ingestion workflow updates the derived index. Unit tests: node tests/mcp-gateway.mjs. SDK test: npm install --no-save --no-package-lock @modelcontextprotocol/sdk@1 && node tests/mcp-sdk.mjs. Live: VOCE_MCP_LIVE=1 node tests/mcp-sdk.mjs.

Compatible clients may configure a custom server using the endpoint. Actual platform registration requires their own connection/approval process. Official MCP Registry registration verified: io.github.voceassociation/voce-research, version 1.0.1. Public JSON-RPC initialization, search and fetch were verified via GitHub Actions run 47568084630. This is not a marketplace approval or a connection in any individual user's account. Pricing or free-tier suitability must be checked with the hosting plan.

## Public tool contract and transport assurance

`search` example: `{"query":"agent identity"}`. `fetch` example: `{"id":"topic:atlas"}`; use the exact ID from a search result in normal client flows. Both tools are read-only and return structured citation data. Their names, required parameters and output shapes are unchanged. HTTPS gateway responses advertise HSTS (`max-age=31536000`, without subdomain or preload directives); the live probe checks a positive HSTS max-age. DNSSEC is a separate zone/registrar deployment gate and is not enabled by this code.

External baseline: [VerifyMCP report](https://verifymcp.io/servers/voceassociation-voce-research/voce), scan 2026-12-16: 73/100, 2 tools, TLS and HTTPS enforcement passed; HSTS, DNSSEC, schema examples and parameter descriptions reported missing. Stability credit depends on 30 days of observation (11 days at that scan). The HSTS and schema remediation was verified in production on 2026-12-16 in [run 49895202970](https://github.com/voceassociation/github/actions/runs/49895202970); the independent score remains pending a fresh scan. The score is not a certification.

## Repeatable public assurance

The registrar and authoritative DNS operator are distinct. On 2026-12-16 the existing Cloudflare zone was pending DNSSEC and the domain owner saved its matching public DS in GoDaddy. [Evidence and propagation check](https://github.com/voceassociation/github/pull/159#issuecomment-7784963897). At that time public DNS still returned authenticated denial of DS and an unauthenticated (AD=false) apex A answer. Registration at the registrar alone is not a validation verdict.

- Offline decision fixtures: `node tests/mcp-dnssec-probe.mjs --self-test`.
- Live read-only check: `node tests/mcp-dnssec-probe.mjs`. Queries only DS and A for voce.life via Google Public DNS and Cloudflare 1.1.1.1; no DNSKEY data or DS digest is printed. `VALIDATED` requires matching nonempty DS RRsets and authenticated DS and A responses from both resolvers. This is the two resolvers' DNSSEC verdict, not a self-contained cryptographic validation. `DS_NOT_VISIBLE` and `PROPAGATING` exit 2; inconsistent, unvalidated or failed checks exit 1; only `VALIDATED` exits 0.
- Open [VOCE MCP gateway Actions](https://github.com/voceassociation/github/actions/workflows/mcp-gateway.yml) and select Run workflow on main for the independent DNSSEC and actual production SDK checks. The DNSSEC job reports separately from gateway availability so pending propagation is never represented as a DNSSEC pass. No new scheduled workflow, publication, credential or environment write is introduced.
- Official resolver API documentation: [Google JSON DoH](https://developers.google.com/speed/public-dns/docs/doh/json) and [Cloudflare JSON DoH](https://developers.cloudflare.com/1.1.1.1/encryption/dns-over-https/make-api-requests/dns-json/).

Do not rewrite working tool names to game an evaluator; validate the actual read-only behavior and wait for external scanning and the 30-day stability window.

### Verified DNSSEC propagation — 2026-12-17

The previous DNSSEC check returned `DS_NOT_VISIBLE` on 2026-12-16. An isolated retry on 2026-12-17 at 07:35:29 UTC returned `VALIDATED`: one matching DS record per resolver; both the DS and apex A answers authenticated (AD=true) at Google Public DNS and Cloudflare 1.1.1.1. [Public DNSSEC job](https://github.com/voceassociation/github/actions/runs/49899838441/job/154130397857). This is the observed resolver verdict, not a claim of an independent cryptographic audit. No DNS change was made during this check.

The same workflow's [gateway verification job](https://github.com/voceassociation/github/actions/runs/49899838441/job/154130401335) passed local tests, index generation, SDK and production HTTPS initialization (HTTP 200, HSTS, MCP 2025-11-25, gateway 1.0.1) and a real production SDK citation round-trip. The earlier [OIDC publication job](https://github.com/voceassociation/github/actions/runs/47568084630) also passed official registry verification. Direct current registry API access was unavailable to the reporting client; no second publication attempted.

VerifyMCP's public [report](https://verifymcp.io/servers/voceassociation-voce-research/voce) still showed 73/100 from 2026-12-16, before this DNSSEC confirmation. A new independent scan is required to establish the revised score; the 30-day stability window remains incomplete.

## Platform connection and review

- ChatGPT: https://chatgpt.com/plugins → + → Add custom MCP server → VOCE Public Research → https://voce.life/mcp → no authentication. Documentation: https://developers.openai.com/plugins/deploy/connect-chatgpt
- Claude: https://claude.ai/customize/connectors → add custom web connector, same name and URL, no sign-in. Documentation: https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities
- Copilot Studio: add new MCP tool, same URL, no authentication. Documentation: https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-add-existing-server-to-agent
- Codex CLI: `codex mcp add voce --url https://voce.life/mcp`

Public registry: https://registry.modelcontextprotocol.io/?search=io.github.voceassociation/voce-research

## Strategic branch discovery

The existing registered MCP endpoint and read-only search/fetch interface serve a unified public index. Search examples include hybrid CPU GPU QPU, open benchmark, quantum computing, post-quantum cryptography, intelligence API, Academy course catalogue, scientific publications, media editorial assets, international scientific industrial networks and intellectual capital. Selected Chinese, Arabic and Hindi equivalents are normalized to the same queries; French and Italian keywords are included in the index.

Each overview has a canonical public URL. The catalog is not an execution gateway, accreditation, security certificate, financial appraisal or clinical validation. Private networks, patient data, credentials and non-public documents remain excluded. Tests verify branch retrieval, exact-ID resolution, public URL boundaries and multilingual equivalence. Independent review and production probes remain required before claiming live rollout.
