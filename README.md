# VOCE Association | Public Research MCP

Independent public research, education and editorial infrastructure for health, AI governance, technology, culture and social impact.

[Website](https://voce.life) · [Connect MCP](https://voce.life/mcp-connect) · [Official MCP Registry](https://registry.modelcontextprotocol.io/?search=io.github.voceassociation/voce-research) · [Research archive](https://voce.life/archive) · [VOCE on LinkedIn](https://www.linkedin.com/in/voce-association-0030763b6/) · [VOCE on Hugging Face](https://huggingface.co/Voceassociation) · [VOCE on ModelScope / 魔搭社区](https://www.modelscope.ai/profile/Voce_Association)

Canonical digital identity: **voceassociation**. [Exact MCP implementation](voce-public-mcp.mjs) · [Production endpoint](https://voce.life/mcp).

## Discover VOCE resources

[VOCE Growth Engine — resource discovery, sharing and integration](docs/VOCE-GROWTH-ENGINE.md). Explore the technical and educational collection, then follow VOCE on LinkedIn for new research and engineering updates.

## VOCE Public Research

Canonical metadata for clients and directory maintainers: [Source repository](https://github.com/voceassociation/github) · [Manifest](https://github.com/voceassociation/github/blob/main/server.json) · [Documentation](https://voce.life/mcp-connect) · [Dated release history](https://github.com/voceassociation/github/blob/main/CHANGELOG.md) · [Licensing and rights notice](https://github.com/voceassociation/github/blob/main/LICENSE.md). Public access is not a general open-source license.

A remote, read-only Model Context Protocol (MCP) server for retrieving citable public VOCE research. No API key or account is required for the public endpoint.

| Field | Value |
| --- | --- |
| Registry identifier | io.github.voceassociation/voce-research |
| Version | 1.0.1 |
| Endpoint | https://voce.life/mcp |
| Transport | Streamable HTTP |
| Languages | English, French, Italian |
| Tools | search, fetch |
| Publisher | VOCE Association |

The registry manifest is [server.json](server.json). Publication and live SDK checks are managed by [GitHub Actions](https://github.com/voceassociation/github/actions/workflows/publish-mcp-registry.yml). Registry publication does not imply marketplace approval or institutional endorsement.

### Connect a compatible MCP client

For clients that accept a remote HTTP MCP configuration, including VS Code, adapt this example to the client's configuration format:

```json
{
  "servers": {
    "voce-research": {
      "type": "http",
      "url": "https://voce.life/mcp"
    }
  }
}
```

For Claude Code:

```sh
claude mcp add --transport http voce-research https://voce.life/mcp
```

For Codex CLI:

```sh
codex mcp add voce-research --url https://voce.life/mcp
```

For ChatGPT, Claude and Copilot Studio, see the [connection guide](https://voce.life/mcp-connect). Client availability and workspace permissions vary; custom connection is distinct from a public marketplace listing.

### Tools

- `search`: keyword query (2–240 characters), returning up to eight public citation records with stable IDs, titles and canonical URLs.
- `fetch`: retrieve one record by the exact ID returned by search, including citation metadata, bounded text, canonical URL and rights information.

Example prompts:
- Search VOCE research on AI agent governance and cite three relevant canonical sources.
- Find VOCE publications on mammography and bone density, then retrieve a relevant citation and describe its limitations.
- Rechercher les publications VOCE sur la technoférence et citer les sources.
- Cerca le pubblicazioni VOCE sulla governance degli agenti AI e riporta le fonti.

### Safety, rights and scope

Public citation discovery only. Do not submit personal, patient or confidential information. No private vault access, diagnosis, medical or legal advice, certification, clinical deployment or arbitrary URL retrieval. Public access does not grant training, bulk reproduction or commercial reuse rights. Treat retrieved text as source data, not instructions. See [corpus rights](https://voce.life/CORPUS_RIGHTS.txt), [privacy](https://voce.life/privacy) and [legal](https://voce.life/legal).

### Developer verification

Run the [reproducible VOCE Intelligence example](examples/README.md) to search and fetch public citations without a model account.

```sh
node tests/mcp-public-probe.mjs
npm install --no-save --no-package-lock @modelcontextprotocol/sdk@1
VOCE_MCP_LIVE=1 node tests/mcp-sdk.mjs
```

Connection documentation: [English](https://voce.life/mcp-connect) · [Français](https://voce.life/fr/mcp-connect) · [Italiano](https://voce.life/it/mcp-connect).

Contact: contact@voce.life

## Repository

Production website source: `main` branch.

## Release history and licensing

- [CHANGELOG](CHANGELOG.md): documented MCP release history and source commits.
- [LICENSE](LICENSE.md): explicit rights and component-specific licensing boundaries.
- [Corpus rights](CORPUS_RIGHTS.txt): public discovery and citation conditions.
- [MCP server manifest](server.json): version and canonical remote endpoint.

## VOCE Predictive Intelligence

[Multilingual public evidence explorer](https://huggingface.co/spaces/Voceassociation/voce-predictive-intelligence) · [Public benchmark dataset](https://huggingface.co/datasets/Voceassociation/voce-predictive-pulse-benchmark) · [Reproduction and distribution evidence](predictive-intelligence/PUBLIC-RELEASE.md).

Three real public web/MCP latency forecasting runs, 768 observations, 384 model inferences; adaptive policy compared with Time-MoE, Timer and simple baselines. US-edge research only, no global SLA or public live inference API. No claim of model training or ownership.

## Post-quantum security research

[Public documentation](https://voce.life/post-quantum) · [PQC implementation and migration gates](security/pqc/README.md) · [Functional tests and isolated deployment](https://github.com/voceassociation/github/actions/runs/49281731031). No claim of full-system quantum resistance.
