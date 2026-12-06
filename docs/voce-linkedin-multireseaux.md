# VOCE — LinkedIn original posts to secondary networks

**Purpose:** secondary syndication of approved, actually published VOCE LinkedIn originals. This pipeline is entirely separate from LinkedIn Featured, the GitHub VOCE AI benchmark, courses and drafts. Giovanni already approves all originals in Adobe / Adobe Express; do not request a second editorial approval.

## Authoritative source

- VOCE primary LinkedIn identity: https://fr.linkedin.com/in/voce-association-0030763b6
- Verified VOCE post URLs start with https://fr.linkedin.com/posts/voce-association-0030763b6_ or a matching LinkedIn feed-update link recorded by the VOCE-owned connector.
- Do NOT substitute https://www.linkedin.com/company/voceassociation/ without separately establishing that it is the verified publishing identity.
- Historical verified source records in data/corpus.ndjson have a platform, source_url, full text and publication date. They do not prove that newer posts have been ingested.
- Daily GitHub Actions: .github/workflows/voce-linkedin-secondary-source.yml checks the latest seven days of the verified repository archive and writes data/syndication/linkedin-verified-queue.json. It is a source gate, not a social publishing action.
- If the queue reports blocked_no_recent_verified_linkedin_sources, the source ingestion has not caught up: DO NOT fill with old content, drafts, Featured items, personal comments or unrelated GitHub work.
- The ChatGPT agent may independently retrieve a new original public VOCE LinkedIn post if source URL, identity, full text and date are verified. A public search snippet alone or an Adobe design candidate does not establish exact text and publication date.

## Daily ChatGPT syndication handoff

The existing automation is "VOCE — LinkedIn vers réseaux" (task 6b14820f330881918f79cface9b31462). On each run:

1. Read the GitHub verified LinkedIn queue and/or a fresh original LinkedIn post directly from an authorised VOCE source. Establish author identity, permalink, exact full text and real publication date.
2. Check Metricool VOCE Association brand 7090850 with timezone Europe/Podgorica for prior and scheduled copies. Use LinkedIn permalink and original text SHA-256 as the duplicate key. Choose no more than two new originals per day from the last seven days, older unshared posts first.
3. Syndicate only on accounts connected with actual publishing rights. Bluesky: faithful summary, up to 300 characters and source link. Facebook: concise institutional French copy and original link. Pinterest: only with original VOCE image, verified board and source URL. Instagram: only with a suitable authorised visual. X/Threads only if available and authorised. No automatic LinkedIn, YouTube or TikTok publishing from this pipeline.
4. Keep VOCE typography and logo, green #054B36 and warm gray #EFEAE0, institutional/human style, no first-person singular or tutoiement, straight double quotation marks only, "Squadra VOCE" when appropriate. No paid services or advertisements; no medical advice, personal information, unverified partnership claims or factual invention.
5. Verify provider status separately per network. Only report a post as published when status is PUBLISHED with the exact public URL. Report SCHEDULED, ERROR and NO_VERIFIED_SOURCE distinctly. On historical Pinterest "You have reached your Metricool account limit" do not retry blindly.
6. Give a short technical distribution report without requesting a new approval.

## Business workspace constraint

A GitHub workflow cannot create or migrate a ChatGPT task into a separate ChatGPT Business workspace. The current ChatGPT task was created in the requesting chat and must be explicitly associated with the correct Business workspace before treating it as a Business-owned agent. This GitHub repository is the durable technical source/handoff for an authorised Business agent, but not proof that it is running in Business.

## Required operating state

A successful GitHub Actions source verification run DOES NOT mean a post was syndicated. It only updates a verified queue. Actual republication requires readable new LinkedIn content plus functional account publishing permissions in Metricool. When either prerequisite is missing, stop safely and report the precise blocker.
