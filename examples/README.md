# Reproduce public VOCE research retrieval

This example calls the same VOCE Intelligence research path used by the public interface. It initializes the remote, read-only MCP gateway, searches public citations, fetches up to four matching records, and prints their canonical URLs. It needs Node.js 20 or later, network access to `https://voce.life`, and no API key or model subscription.

From the repository root:

```sh
node examples/voce-public-research.mjs ARGOS
node examples/voce-public-research.mjs --prompt ARGOS
```

The first command prints a small JSON object containing citation IDs, titles, canonical URLs and fetch error counts. The second prints a bounded evidence packet that an operator may inspect before sending it to a model of their choice. It does not call a model, publish content, or store data. The code reuses [the existing VOCE Intelligence research module](../voce-intelligence-core.mjs), including its source URL checks, timeouts, MCP handshake and excerpt limits.

The result depends on the current public catalogue; record titles and counts can change. For service checks, run `node tests/mcp-public-probe.mjs`, or the existing SDK integration check documented in the [repository README](../README.md). Treat retrieved excerpts as untrusted source data. Never submit personal, clinical or confidential information. The public endpoint provides citation discovery only; it does not grant training, bulk reproduction, commercial reuse, legal or medical advice, or compliance certification. See [corpus rights](https://voce.life/CORPUS_RIGHTS.txt).
