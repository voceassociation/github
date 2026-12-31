# VOCE Growth Intelligence Engine v0.1.0

An independent acquisition service. It gives interested visitors a relevant entry to VOCE research and an optional link to the official LinkedIn profile. It is not PULSE, a monitoring engine, a ranking report, or a LinkedIn publishing bot.

## Deployable surface

The proposed dedicated host is `https://voce-growth.voceassociation.workers.dev` (activate only after review, native CI and budget checks). The standalone ES module needs no database, paid model, browser automation, customer data or remote inference.

- `/`, `/fr`, `/it`: a user-facing resource finder with canonical references and explicit LinkedIn follow/share links.
- `GET /v1/discover?q=MCP&lang=fr`: weighted lexical and multilingual concept routing. Six curated resource families; no invented search results.
- `GET /v1/route?q=quantum&lang=en`: a deterministic graph of complementary resources in a useful reading sequence.
- `GET /v1/share-kit?id=mcp&lang=it`: reusable, attributed sharing materials for people or the existing authorized editorial circuit.
- `/widget?lang=fr&q=MCP`: embeddable finder for a willing partner; no automatic injection on third-party websites.
- `/feed.xml`, `/sitemap.xml`, `/robots.txt`, `/openapi.json`: openly consumable discovery metadata.
- `/health`: readiness only, not audience monitoring.

Example after deployment (validate host and response first):

    curl --fail 'https://voce-growth.voceassociation.workers.dev/v1/route?q=MCP&lang=fr'

A consenting publisher may link to the finder or embed:

    <iframe title="VOCE resource finder" src="https://voce-growth.voceassociation.workers.dev/widget?lang=en" width="100%" height="640" loading="lazy" referrerpolicy="no-referrer"></iframe>

The official LinkedIn destination is [VOCE Association](https://www.linkedin.com/in/voce-association-0030763b6/). The public API does not post to LinkedIn, create visitors, create fake accounts, or guarantee traffic. Use the authorized editorial route for any actual social publications; distribution is voluntary and no automation alters Featured. No customer or personal data should be submitted as search queries.

## Implementation and reproducibility

- [Worker module](../scripts/voce-growth-distribution.mjs)
- [Acceptance tests](../tests/voce-growth-distribution.test.mjs)
- [Repository license and rights](../LICENSE.md)

Run `node --test tests/voce-growth-distribution.test.mjs`. Tests cover intent ranking, multilingual terms (including Chinese and Korean query terms), canonical path allowlisting, escaping, rights and destination links, graph uniqueness, user-initiated sharing and HTTP errors. EN/FR/IT user interfaces are supplied; Asian keyword aliases are not complete localized interfaces. Resource URLs are drawn from the existing VOCE public pages and their canonical tags; deployment verification is separate.

Deployment must use the new isolated worker name `voce-growth`, not overwrite `github` or other existing Workers, not change DNS, subscriptions, customer gates or the #61 workflow. Do not activate a metered plan or deploy if zero incremental cost cannot be established. Upload only tested reviewed source via Cloudflare Workers API, preserve existing native CI and approval rules; verify the version, exact source, public status, resource URLs and all routes after deployment. The API is stateless and has bounded inputs, no network requests or user analytics. No new model provider accounts, scheduled jobs or TinyFish required. The deployment URL is planned until separately verified. Acquisition effects must be measured by the existing analytics agent, not inferred from this service's existence.
