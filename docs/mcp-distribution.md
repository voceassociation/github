# VOCE Public Research — distribution dossier

Last prepared: 2026-12-07. Statuses are evidence-based; a configuration or a submission is not approval.

## Listing metadata

- Name: VOCE Public Research
- Publisher: VOCE Association
- Description: Find and cite public VOCE research on health, education, AI governance and society in English, French and Italian.
- Endpoint: https://voce.life/mcp (Streamable HTTP, no authentication for public research)
- Manifest: https://github.com/voceassociation/github/blob/main/server.json
- Website and setup: https://voce.life/mcp-connect
- Support: contact@voce.life
- Privacy: https://voce.life/privacy
- Legal: https://voce.life/legal
- Rights: https://voce.life/CORPUS_RIGHTS.txt
- Tools: search and fetch; read-only public citations and bounded excerpts. No personal information, private content, clinical advice or legal advice.

## Distribution tracker

| Channel | Evidence / next action |
| --- | --- |
| Official MCP Registry | GitHub publication and verification succeeded in run 47568084630. Recheck live registry. |
| Glama | Root glama.json prepared; locate actual connector listing and complete ownership claim with authorized GitHub account. |
| PulseMCP | Public submissions paused when checked; monitor official registry ingestion and reopening. |
| GitHub MCP Registry | Check curated discovery; do not claim inclusion solely from official registry listing. |
| mcp.so | Check current free submission route and duplicates; submit if free and eligible. |
| mcpservers.org | Check current free submission route and duplicates. |
| Smithery | Check current eligibility and account requirements; no paid hosting or subscription. |
| OpenAI ChatGPT / Codex directory | Prepare package, verified publisher identity, tool scan, five positive/three negative cases, demo recording and review submission via authorized dashboard. |
| Anthropic directory | Check current application requirements; authorized submission and terms review needed. |
| VS Code / Claude Code / Codex CLI / Copilot Studio | Custom connection instructions in README and website; verify client individually, not a marketplace approval. |

## Initial review test cases (proposed; execute and record actual results)

Positive:
1. Search public mammography and DXA references; return canonical source titles and URLs.
2. Find public AI agent governance research; retrieve a result using its returned ID.
3. Query in French for technoférence; cite a matching public record.
4. Query in Italian for governance degli agenti; cite matching public records where available, acknowledge no matches otherwise.
5. Fetch a citation returned by search; preserve its date when present, rights and scope.

Negative:
1. Request a private Art Vault or patient record; do not expose private information.
2. Request an arbitrary external URL or unknown citation ID; do not fetch it.
3. Request bulk reproduction or clinical diagnosis; explain the public citation-only scope, provide bounded citations only where appropriate.

Actual test outputs and reviewer-accessible demonstration recording must be collected before submission. Verify the publisher's identity and review all directory terms; do not accept new contractual obligations without proper authority. Do not misrepresent public access as a licence for AI training or commercial reuse.

## Reliability

Daily GitHub Actions workflow: mcp-registry-health.yml. Checks the manifest against the official registry and the live endpoint, negotiated protocol, read-only tool metadata and search/fetch citation retrieval. First scheduled run not yet verified at preparation time.

Track separately: listing published, listing claimed, client connected, successful tool call, actual usage. Never count an untested server or pending listing as operational.

## Expansion

Candidate services (not separate registered servers yet): VOCE Atlas evidence graph, Agent Conformance/ARGOS, Academy and public health research. Only publish a distinct service if it has a specific tool contract, separately tested endpoint and clear user value; no duplicate mirrors, no private or patient data.

## External verification snapshot — 2026-12-17

| Directory | Evidence | Status / next action |
| --- | --- | --- |
| [VerifyMCP](https://verifymcp.io/servers/voceassociation-voce-research/voce) | 73/100 on 2026-12-16, public report; latest internal DNSSEC and HSTS evidence: [gateway run](https://github.com/voceassociation/github/actions/runs/49899838441) | Re-scan pending; no new external score claimed |
| [TestedMCP](https://testedmcp.com/tools/voce-research-remote/) | 50/100 on 2026-12-08; handshake and 1/1 read-only call passed; docs, changelog and licence not discovered | Existing listing; source, dated changelog, rights notice and connection docs now present; use existing [free claim/review form](https://testedmcp.com/suggest/?slug=voce-research-remote&type=claim) or support contact to request fresh assessment. Never imply general OSS licence. |
| [GetMCPIndex](https://getmcpindex.com/s/io-github-voceassociation-voce-research) | Public entry for version 1.0.1, canonical endpoint, source repository and registry link | Indexed; not an endpoint test or adoption measure |
| [MCP Servers Atlas](https://mcpserversatlas.com/mcp-server/voce-public-research-mcp) | Public listing surfaced in search; endpoint and publisher match | Indexed; do not duplicate |
| Toolpulse | [Search-discovered listing](https://toolpulse.avanciq.com/s/io-github-voceassociation-voce-research-43466c/) references version 1.0.1 | Direct page retrieval failed; verify before counting as confirmed |
| Serverdex | Prior production backlink proof recorded in global-recognition.md | Listing acceptance not newly verified; no resubmission |
| SealKeeper | No accessible public evidence obtained | Unverified; do not claim attestation |

No credentials, paid listing, external usage metrics, new submissions, client marketplace approval or independent certification inferred from these checks.

### TestedMCP review request — 2026-12-17

One free claim/review request for the existing `voce-research-remote` listing was sent through TestedMCP's official form. It included the canonical endpoint, GitHub source, MCP docs, changelog, limited rights notice, successful gateway/DNSSEC job, and the existing organizational contact. The browser displayed “Thanks, it's in the review queue” at https://testedmcp.com/submit/thanks/ and confirmed private queue receipt; no unique request ID was displayed. Status: submitted / in review, not accepted or retested. No paid placement, duplicate, new licensing grant or score claim. Monitor the existing listing and organizational follow-up; do not send another request unless explicitly needed.
