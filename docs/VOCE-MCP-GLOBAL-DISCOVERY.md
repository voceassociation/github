# VOCE Public Research: international integration quickstart

Updated 2026-12-29. A public, read-only citation-discovery MCP from VOCE Association. No API key for this endpoint.

- Endpoint: https://voce.life/mcp (Streamable HTTP)
- Registry identity: `io.github.voceassociation/voce-research`, version 1.0.1
- Connection guide: https://voce.life/mcp-connect
- Global recognition and evidence: https://voce.life/global
- Independent discovery: [VerifyMCP](https://verifymcp.io/servers/voceassociation-voce-research/voce), [AI Gate](https://aigate.me/en/library/mcp/voce-public-research), [Glama](https://glama.ai/mcp/connectors?query=VOCE%20Public%20Research).
- Read-only tools: `search(query)` returns citations; `fetch(id)` retrieves their public citation content. No access to private or patient records. Not a medical recommendation service.

## Connect a compatible client

Use your client's remote MCP configuration and add URL `https://voce.life/mcp`. For clients accepting the common mcpServers URL format:

```json
{"mcpServers":{"voce-public-research":{"url":"https://voce.life/mcp"}}}
```

Test with an ordinary HTTPS JSON-RPC call:

```bash
curl -sS https://voce.life/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  --data '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"quickstart","version":"1"}}}'
```

## International query examples

The current citation corpus principally uses English, French and Italian. Selected topic aliases in the other scripts below are supported; this is not full multilingual translation or an endorsement by any model vendor. Examples checked against the V6 build locally on 2026-12-29.

| Language/script | Query | Returned citations |
|---|---|---:|
| English | AI governance | 8 |
| Français | oncologie clinique | 8 |
| Italiano | esoscheletri | 1 |
| 简体中文 | 人工智能治理 | 8 |
| 繁體中文 | 人工智慧治理 | 8 |
| हिन्दी | एजेंट की पहचान | 8 |
| العربية | حوكمة الذكاء الاصطناعي | 8 |
| 日本語 | エージェントの識別 | 8 |
| 한국어 | 에이전트 신원 | 8 |

For model-agnostic integrations including compatible Qwen, GLM, Kimi, Mistral, Granite or other clients, use the remote endpoint only when the client supports this transport directly or via an approved adapter. No vendor partnership, native integration or certification is asserted.

## Responsible citation workflow

Search, select a returned ID, fetch, then open the source URL. Keep source provenance and dates. Citation count indicates technical execution, not relevance or evidence quality; confirm claims against primary sources. Do not send sensitive information in query parameters.

## Directory maintainers

Use the stable registry identity and HTTPS endpoint above; do not duplicate entries under aliases. Links are free to share. Directory rank and measured latency vary; a Top 10 rank is not asserted. No paid listing requested.
