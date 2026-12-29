# VOCE public MCP isolated deployment — 29 December 2026

Production receipt of the owner-authorized dedicated Worker, **not** a deploy workflow. Do not edit or redeploy the shared `github` Worker.

- Worker: `voce-mcp-public`, ID `e71d54430b0c4cf79bebb6e060c9ff19`.
- Version 1: `41d47809-f697-4bb5-97ae-28b4d4996399`; deployment `e2d3b8bf-1f93-4bf8-a2aa-9751012c9863` at 10:04:38 UTC, 100%.
- Canonical exact route: `voce.life/mcp`, ID `c81e62b57fe54a4e8446ec3c202bd9fc`. Do not use a prefix wildcard: `/mcp-connect` is an unrelated website page. Query/trailing slash/legacy aliases remain on the old catch-all.
- Source merge: `1d0f4b9bd48d456dfd3e7f3ef3e8589eecfc94d6`. Test/prototype provenance: `8222ee3b95d05c78da8aa9e4863a2817910f740b`.
- SHA256 of uploaded files:
  - public-only-entry.mjs: `9fdb6cd44341f471f6416860df9b46117cc641a8ebfbc3bbc583af50217a9be0`
  - voce-public-mcp.mjs: `da65119a1f43b0a3d5e1dc0ae1ed6229be768e517125b54aa3738616f01b0f18`
  - voce-search-vocabulary.mjs: `16005edcb39a00b9dca04e4cae97049f638d75742e6d060ce3342ff60b93a02d`
  - assets/data/mcp-public-index.json: `e748d964642c97fc8fa1edae4d738915cbd65a63ada0c9818d689e03ecd6c4b4`, 2,274,562 bytes, 1,981 records.
- Runtime: compatibility date 2026-09-29; main module public-only-entry.mjs; ASSETS only; run_worker_first true; no private binding, cron, workers.dev, preview URLs, log export or paid add-ons. Cloudflare upload API startup_time_ms 1. Public index is a static asset, version-pinned.
- Reproduce the exact isolated staging directory locally: `node tests/mcp-public-isolation-lab.mjs --keep`. Test-only candidate config names the research Worker, has no routes and no public URLs; do not deploy that config unchanged.
- Live [gateway assurance](https://github.com/voceassociation/github/actions/runs/52497311679) and [transport benchmark](https://github.com/voceassociation/github/actions/runs/52483663171/job/162410673414). 100 requests, 0 errors, ORD, global sample P50/P95/P99 28.165/62.614/125.878ms. Fresh P95 66.360ms, reused P95 25.915ms. Not a global SLA or certified BOTERNITY rank.
- Rollback: remove **only** the exact route above, after confirming its current script is still voce-mcp-public, which exposes the unchanged shared catch-all again. Preserve both broad routes and the main deployment `b87d37b9-2d25-4251-9c5c-46353ad02ef1`. Do not delete the Worker or alter DNS/TLS.
- Maintenance requirement: when the reviewed public index or gateway source changes, stage a new dedicated version with the exact public subset only, re-run parity/security/contract tests, verify startup and asset binding, and use a reviewed native deployment with a rollback candidate. Do not silently rebuild from the root site or enable the old broad trigger. No recurring publication is set up by this receipt.
- Budget: no new paid product, subscription or inference. Existing account billing read remains unavailable; no inference of actual invoice.
- Shared coordination: https://github.com/voceassociation/github/issues/61#issuecomment-8181945156 and https://github.com/voceassociation/github/pull/204#issuecomment-8181943767.
