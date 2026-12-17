# Changelog — VOCE Public Research MCP

## Unreleased — documentation
- Clarify public access, licensing boundaries and reproducible verification in repository documentation.

## 2026-12-17 — production assurance (server version remains 1.0.1)

- DNSSEC validated at both Google Public DNS and Cloudflare 1.1.1.1 ([job evidence](https://github.com/voceassociation/github/actions/runs/49899838441/job/154130397857)).
- Public HTTPS/HSTS, local and production SDK checks succeeded ([gateway job](https://github.com/voceassociation/github/actions/runs/49899838441/job/154130401335)).
- Documented private vulnerability reporting and preserved existing corpus rights.

## 2026-12-16 — compatible gateway hardening

- Clarified read-only tool contracts, schema examples and parameter descriptions; added HTTPS HSTS ([PR #159](https://github.com/voceassociation/github/pull/159)).
- Added a separate fail-closed, two-resolver DNSSEC check and repeatable public SDK assurance ([PR #160](https://github.com/voceassociation/github/pull/160)).

## 1.0.1 — 2026-12-05
- Repair MCP route and enable validated registry publication ([commit](https://github.com/voceassociation/github/commit/b92d8bd2a5864915b25462ca6e49678007e92035)).

## Initial implementation — 2026-12-05
- Introduce isolated read-only citation gateway, SDK tests, public citation index and EN/FR/IT connection documentation ([commit](https://github.com/voceassociation/github/commit/c3d6a2383e3d9a38c72b1dc9d5c218663d2be48e)).
