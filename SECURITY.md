# Security reporting — VOCE Association

## Scope

This document covers the public VOCE services and software in this repository, including VOCE Public Research MCP (version 1.0.1 at the time of writing). For service scope and reproducible tests, see [MCP gateway](docs/mcp-gateway.md). For rights and component-specific licenses, see [LICENSE.md](LICENSE.md). This policy does not grant permission to test third-party systems or access private data.

## Report privately

Send a concise vulnerability report to the existing public organizational contact: [contact@voce.life](mailto:contact@voce.life), with subject `Security report – VOCE`, or the existing reporting mailbox `voceassociation@gmail.com`. Use the repository's private vulnerability reporting feature only if GitHub shows it is enabled. Do not post exploitable details in a public issue.

Include the affected public URL or repository path, observed version or commit, reproduction steps using non-sensitive synthetic data, expected and actual behavior, and potential impact. Redact credentials, session identifiers, personal or patient information and private records. Do not attach secrets or full data dumps. Do not attempt to access or exfiltrate restricted information, disrupt services, perform load tests, or widen testing beyond authorized public scope.

Coordinate disclosure with VOCE before publicly sharing details that could expose users to harm. Security reports are accepted for the current public production service and maintained source on the default branch. Production changes require documented tests and native GitHub/Cloudflare review for internal VOCE MCP/SDK; customer operations retain applicable ARGOS governance and review. Neither response time nor a bounty is promised. This document is not a certification, safe-harbor agreement, or claim that all versions or services are security-audited.

Public evidence: [MCP gateway assurance](docs/mcp-gateway.md) · [Distribution dossier](docs/mcp-distribution.md).
