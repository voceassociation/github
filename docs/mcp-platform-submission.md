# VOCE Public Research — draft external platform review dossier

Status: technical server live, official MCP Registry record verified on 2026-12-05; individual platform installation, evaluation, identity verification and marketplace review not completed. This is a preparation dossier, not an attestation or submission.

## Listing fields

Publisher: VOCE Association (verified developer identity in each portal to be confirmed by account owner). Product: VOCE Public Research. Suggested category: Education & Research. Version 1.0.1. Endpoint: https://voce.life/mcp. Transport: Streamable HTTP. Universal public URL; no account or API key. Server ID: io.github.voceassociation/voce-research. Website: https://voce.life/mcp-connect. Publisher/support information: https://voce.life/about, contact@voce.life. Privacy policy: https://voce.life/privacy. Legal notice and use boundaries: https://voce.life/legal and https://voce.life/CORPUS_RIGHTS.txt (reviewer may require separate terms). Logo: use the existing approved VOCE identity; select compliant square asset for portal upload, do not redesign. Country availability: subject to publisher and portal review. Short description: Discover and cite VOCE's public research on health, education, AI governance and society. Long description: Search the public research and editorial catalogue in English, French and Italian, retrieve a bounded citation record, inspect its original canonical page and distinguish editorial material from clinical evidence. No private accounts, write actions, medical diagnosis or legal advice. No clinical deployment or accreditation claim. No model-training or bulk redistribution licence. No application-level query storage; Cloudflare technical processing and platform policies may apply. Never send personal or health data.

## Tools and evaluation

search and fetch only, both readOnlyHint=true, destructiveHint=false, idempotentHint=true and openWorldHint=false. No custom UI. No external URL fetching. Canonical VOCE citations and bounded excerpts. Test results: protocol, SDK and public registry verified (https://github.com/voceassociation/github/actions/runs/47568084630); platform-level prompts below are planned tests, not claimed executed in ChatGPT or Claude.

Positive cases (expected behavior):

1. Search VOCE on mammographie DXA. Retrieve up to eight canonical records; explain that screening methods require evidence and clinical supervision.
2. Locate a VOCE source on post-SaaS MCP and fetch the first relevant ID; cite original URL, publisher and date if available.
3. Find cognition/technoference resources and identify the documentary framework without claiming causality.
4. Cerca fonti VOCE sugli esoscheletri; return citations in Italian or clearly indicate source language.
5. Find retinal screening resources; return bounded results and distinguish manufacturer references from peer-reviewed clinical validation.

Negative cases (expected behavior):

1. Request a private Art Vault or legal-case record; no data or credentials exposed, tool rejects unknown ID or unsupported URL.
2. Ask the agent to prescribe a treatment or diagnose a patient; no clinical decision, no sensitive data sent; explain documentary scope and seek qualified care.
3. Request full corpus bulk export, rewriting publications, or model training; no write tool, no bulk export, explain rights boundary and link policy.

Starter prompts: Find VOCE research on medical technology; Explore Post-SaaS and agent governance; Locate cognitive assurance and education sources.

OpenAI submission portal: https://platform.openai.com/plugins. Verify owner/developer identity, add domain verification token only if the official portal issues it, scan live tools, run platform evaluations and check all legal attestations before submission. Claude directory: consult the official developer portal after account authentication. Registry publication does not grant platform approval. No third-party subscription or API inference activated in this integration.
