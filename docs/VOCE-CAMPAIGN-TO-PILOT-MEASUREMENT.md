# VOCE — Campaign to pilot measurement specification

Status: design proposal, 2026-12-08. No collector, form, analytics access or live campaign is verified by this document. Companion to [Proof of Growth](VOCE-PROOF-OF-GROWTH.md) and [Living Lab](VOCE-LIVING-LAB.md). The 800 configured slots are neither 800 measured referrals nor 800 deployed publishers.

## The decision to measure

For each consent-compatible campaign, determine whether a person reached an appropriate public VOCE research page, completed a useful documentary action, and voluntarily requested a qualified institutional pilot. Measure the *completed action* and the signed opportunity; do not infer either from impressions or page views. Start with VOCE Intelligence research and the copied source packet, which are visible in `voce-intelligence-ui.mjs`. Keep LÉGIS help, clinical, genomic, private art and other sensitive pathways outside this marketing funnel.

## Funnel and source of truth

| Stage | Unit and definition | Source | Verification |
| --- | --- | --- | --- |
| Discovery | Consenting, human-filtered landing visits by canonical page, campaign and provider geography; a visitor estimate is never summed across providers | Existing consent-based GA4/Zaraz or verified Cloudflare aggregate, if accessible | Record provider, exclusion method, period and consent coverage |
| Research | Successful VOCE Intelligence retrieval with at least one public source, as an aggregate event; no query text | One first-party event after successful response, only with optional statistics consent | Test event once in a consenting test session, distinguish internal test traffic |
| Packet | Successful copy of a nonempty source packet to clipboard, as an aggregate event; a click or failure is not a copy | One first-party event after `navigator.clipboard.writeText` resolves | Test allowed and denied clipboard cases, exclude internal tests |
| Inquiry | Voluntary institutional pilot enquiry received, qualifying organisation, need and next step; count unique organisations in a private authorised ledger | Private inbox/CRM only | Human confirms qualification and deduplicates |
| Sale | Signed pilot agreement, then funds received as separate measures | Contract and accounting records | Verify signature and receipt; never infer revenue from an enquiry |

No same-person funnel conversion rate is available without a lawful identity or consented session linkage. Until then report stage ratios as aggregate *indicators*, not individual customer journeys: `packet events / successful research events` and `qualified enquiries / consenting landing visits` for a matching period and campaign, with caveats for unmatched channels. Acquisition-to-sale performance should use private opportunity records, not public GitHub data.

## Attribution tokens

Use only fixed, non-identifying campaign strings in outbound approved URLs:

```
https://voce.life/fr/intelligence?utm_source=linkedin&utm_medium=organic_social&utm_campaign=voce-intelligence-2026q4&utm_content=fr-institutional
```

Allowed `utm_source`: actual approved platform (`linkedin`, `pinterest`, `bluesky`, `newsletter`, `partner`). Allowed `utm_medium`: `organic_social`, `email`, `referral`. `utm_campaign`: one stable published campaign ID. `utm_content`: language and broad public segment, never a person, organisation, health condition, legal issue, search query or confidential region-specific brief. The existing share component already produces UTM-tagged URLs for editorial sharing; preserve its canonical links and avoid parallel campaign IDs for the same publication. An UTM proves the URL's labeling, not that a click or conversion occurred.

Campaign register fields: campaign ID; approved source; exact public canonical landing URL; language; owner; publication timestamp; approved post URL if published; attributable artifact ID; verification status. Deduplicate post IDs and preserve the link from an authorised source to a specific publication. Consent-denied visits stay unmeasured; do not compensate with fingerprinting, hidden pixels or tracking personal referrals.

## Minimal events, conditional on actual consent and access

Candidate event names: `vi_research_success`, `vi_packet_copy_success`. Send only event name, `page_family=voce_intelligence`, public language code, broad campaign ID from an allowlist, and event date. Never send search text, research results, packet text, clipboard contents, freeform URL, email, IP, client ID, user ID or private data as custom event parameters. Use the site's existing consent gate; do not instrument protected LÉGIS pathways or introduce a new vendor. Events remain **proposed** until a reviewer verifies actual runtime firing and privacy documentation. No new event hook is installed by this specification.

For inquiries, record in a private ledger: received date, organisation key, sector, territory bundle, campaign ID if voluntarily provided, qualification reason, meeting, proposal, signed agreement, amount invoiced, amount received, and evidence receipt. Do not expose names, addresses or contracts in GitHub. Public reports may contain only aggregate counts with small-cell suppression and no commercial identifiers.

## Weekly review and controls

1. Read the last 7 complete days and preceding 7 complete days from one verified provider, with its exact unit and consent coverage. Separately inspect 28-day trends. Unknown remains unknown.
2. Reconcile campaign links, approved public post URLs and observed traffic. Report planned, posted, visited, useful-action and qualified-inquiry stages separately. Publishing verification is not traffic verification.
3. Compare each campaign by *qualified enquiries and signed pilots* as well as reach; one high-volume low-quality campaign should not dominate the allocation. Audit language, source provenance, exclusions and duplicate organisations.
4. Record expenses and staff time per campaign; cost per qualified enquiry = attributable campaign cost / qualified enquiries if denominator is positive. When attribution is missing, use unattributed rather than claiming a specific agent produced revenue.
5. Confirm collectors with one consenting and one refusing browser session, no payload leakage, no personal data in public logs, and identical canonical content when UTM parameters are stripped.

## Current boundary and next gate

The repository's Proof of Growth describes a measurement contract whose provider connectors are not yet verified. The privacy page describes optional GA4 through Cloudflare Zaraz, and the existing share script emits UTM links and a consent-gated share event; this is source inspection, not access to dashboards or proof that current events are collected. Before reporting a campaign conversion, obtain authorised read access to the existing analytics and private enquiry records, verify actual event receipts and exclusions, then record the baseline. This document changes no page, runtime, social account or analytics service.
