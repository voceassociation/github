# VOCE Growth Intelligence Engine v0.2.0

The independent acquisition service connects four technology entry points to useful, source-linked evaluations and voluntary community discovery. It is not PULSE, a monitoring system, a traffic generator, an MCP runtime replacement or a LinkedIn publisher.

## Start with an operational capability or documented implementation

| Capability | First useful action | Evidence |
| --- | --- | --- |
| MCP | [Connect to public research](https://voce.life/mcp-connect) and retrieve a citation | [Manifest and distribution](mcp-distribution.md) |
| Agents | [Choose an agent profile](https://voce.life/connect-agents) and evaluate with your own model | [Router and CPU evidence](voce-agent-router.md) |
| Quantum SDK | [Python on PyPI](https://pypi.org/project/voce-quantum/) or [JavaScript on npm](https://www.npmjs.com/package/voce-quantum-sdk); reproduce a MaxCut example | [SDK documentation](../quantum-sdk/README.md) |
| Predictive Intelligence | Reproduce the [forecasting experiment](../predictive-intelligence/README.md) | [Synthetic CPU pilot, 30 December 2026](../predictive-intelligence/benchmark-evidence-2026-12-30.json) |

Follow the [official VOCE LinkedIn profile](https://www.linkedin.com/in/voce-association-0030763b6/) for research, engineering and publication updates. These are voluntary paths. No implied commercial deployment or external adoption; the predictive benchmark is explicitly a synthetic pilot, not real-world or clinical validation. Quantum workflows and published releases do not establish quantum advantage.

## Acquisition API and distribution surfaces

Proposed isolated deployment: `https://voce-growth.voceassociation.workers.dev` (not live until separately verified). The module is self-contained: no database, LLM call, TinyFish, tracking, API key or background polling.

- `GET /v1/activate?q=MCP%20agent%20SDK%20forecasting&lang=fr`: intent-matched capability bundles, with real source references, evaluation steps, cross-capability discovery, optional LinkedIn link and share URL. Unrelated queries return no capability instead of advertising.
- `GET /v1/capabilities?lang=en`: catalogue of all four capabilities; optional exact `id`.
- `/capability/{mcp|agents|sdk|predictive}/{en|fr|it}`: 12 distinct, hand-authored evaluation guides and navigation between complementary capabilities; static HTML prepared at module initialization, no dynamic inference. Canonical/hreflang, Open Graph, WebPage JSON-LD, sitemap, feed and plain-text `/llms.txt` discovery. English, French and Italian are the localized interfaces. Query aliases also cover selected Chinese, Japanese, Korean, Arabic and Hindi terms; this is not a claim of full translation, country coverage or actual indexing.
- Existing `/`, `/fr`, `/it`, `/v1/discover`, `/v1/route`, `/v1/share-kit`, `/widget`, `/openapi.json`, `/feed.xml`, `/sitemap.xml`, `/robots.txt`, `/health` preserved. 15 indexable landing URLs in the sitemap. Query results are not search-indexable; arbitrary query variants of capability pages are not cached.
- `/v1/activate` is intended only for explicit technology discovery, not automatic promotional insertion into unrelated MCP responses, SDK output or customer workflows. Documentation entry points are direct public links, independent of the proposed Worker.
- The JSON API serves source-linked evaluation guides. It does not execute user workloads, change Featured, or publish social posts. Actual distribution via the authorized editorial circuit is unchanged. Do not pass personal, confidential or clinical data.

## Technical demonstration (31 December 2026)

Run `node --test tests/voce-growth-distribution.test.mjs`. 48 local acceptance tests passed, including 22 multilingual technology-intent cases, evidence pins, all 12 localized landing routes, structured data, deduplication, cross-capability routing, legacy compatibility and no fallback advertisement.

```sh
# From the repository root; compare to the tested candidate's v0.1.0 commit.
git show 308c965587e3c1f1b828c785bc5eee3d195bde05:scripts/voce-growth-distribution.mjs > /tmp/voce-growth-v1.mjs
node scripts/voce-growth-benchmark.mjs /tmp/voce-growth-v1.mjs
```

Local Node v24.24.0 Linux x64, AMD EPYC 9V74, single JavaScript process, warmed; 100,000 synthetic in-memory queries per round, three rounds / median, ten fixed queries and three locales. Baseline discovery: 6.861 s (14,576 ops/s); optimized discovery: 0.924 s (108,208 ops/s), **7.42x** throughput, both with the same aggregate checksum (90,000 result records; individual routing regressions tested separately). New capability matcher: 2.615 s (38,247 ops/s). Additional local test: 10,000 serialized capability HTML responses in 0.665 s. The measured run preceded the final addition of structured page metadata and feed entries; it tests the same retrieval algorithm, not final hosted performance. Source code and test script permit reproduction. These are local CPU operations, not network RPS, external users or public traffic; Cloudflare latency, cache behavior and quotas require separate deployment evidence.

## Traffic potential: transparent scenario, not a forecast

The acquisition API exports a pure `scenario` function. No telemetry. Supply eligible, non-overlapping daily discovery opportunities only, not agent slots, bots, API calls, impressions or a sum of overlapping audiences. Example with assumed 25% discovery and 10% voluntary click-through to LinkedIn:

| Eligible daily opportunities | Daily LinkedIn clicks (scenario) | 30-day clicks (scenario) |
| ---: | ---: | ---: |
| 1,000 | 25 | 750 |
| 10,000 | 250 | 7,500 |
| 100,000 | 2,500 | 75,000 |
| 200,000 | 5,000 | 150,000 |

These input counts and conversion rates are hypothetical, not observed. Clicks are not unique visitors, followers or signed clients. A 100,000-click month requires 133,334 unique eligible daily opportunities at these assumed rates; code throughput is not evidence of those opportunities. The existing independent analytics owner measures realized eligible opportunities and voluntary clicks if available. No automatic synthetic traffic.

## Deploy, review and cost boundary

Deploy only after native review/CI and confirmation that the isolated worker can run without incremental charges. No additional paid services, DNS changes, subscriptions, credentials, external writes or modifications to existing core MCP/SDK/agent/predictive runtimes. Use dedicated `voce-growth` only. Keep the existing #61, PULSE and editorial pipelines independent. Verify public endpoint, version, exact source, canonical references, cache semantics, indexability and actual public availability before claiming deployment; do not claim external indexing or growth until evidence exists. A Cloudflare Worker is not automatically deployed by this PR's tests.

Implementation: [Worker](../scripts/voce-growth-distribution.mjs) · [Tests](../tests/voce-growth-distribution.test.mjs) · [Benchmark](../scripts/voce-growth-benchmark.mjs) · [Repository rights](../LICENSE.md).
