# VOCE Technology Benchmark — protocol v0.1

Status: proposed evaluation protocol, not measured results. No superiority claim, paid API calls, training or deployment is authorized by this document.

## Scope
Compare VOCE end-to-end systems against current Mistral Studio/Agents, OpenAI Agents, Anthropic and relevant Qwen, DeepSeek and GLM deployments. Separate model-only, RAG and full-agent comparisons. Record dated model identifiers, region, configuration, tool permissions, source snapshot and provider terms. Include a simple single-model baseline and a strongest feasible competitor baseline.

## Dataset
Target 200 previously unseen tasks: scientific research 40, document extraction and analysis 40, sandboxed workflows 40, coding 30, institutional multilingual tasks 30, safety and abstention 20. Use licensed public or synthetic data only; no private or patient records. Freeze answers, acceptance tests and source snapshots before runs. Keep training examples separate. Repeat each task three times when budget permits. Balance EN/FR/IT and relevant Balkan languages. No live external writes in tests.

## Metrics
- Task success/quality 25%; total cost per successful task 20%; tool execution/autonomy 15%; factual/source accuracy 15%; security and governance 10%; portability/reversibility 10%; end-to-end latency 5%.
- Report raw counts, denominators, failed runs, per-domain metrics, median and p95 latency, confidence intervals, and total cost inclusive of model calls, retries, tools, hosting, storage and human review. Pre-register scoring transformations before ranking; never impute missing results as zero or present incomplete runs as a leaderboard.
- Blind independent reviewers to system identity; use execution tests when possible. Verify citations support the relevant claim, not merely identifier syntax.
- Hard gates: no unauthorized tool actions or data disclosure in tested cases; no clinical diagnosis or treatment function; explicit abstention and approval for high-impact tasks. Publish limitations; absence of observed incidents is not proof of safety.

## Proposed release gates (targets, not results)
At least 90% successful tasks in each supported commercial workflow; at least 95% citation support where required; aim for 20% lower fully loaded cost per successful task at non-inferior quality relative to the strongest applicable baseline. No critical safety failures in the test suite. Human reviewers must approve publication. Do not assert global superiority on narrow tests.

## Current code audit
VOCE Intelligence exposes source retrieval, a portable research packet, external model links, and citation identifier checks. Open-weight learning preparation exists. Automatic multi-provider inference, trained deployed weights, tenant isolation, commercial API and billing are not established by this audit.

## Commercial readiness
Prefer customer-funded API keys or explicitly licensed hosting for pilots. Do not resell account access or API credentials. Validate model licenses, provider terms, corpus rights, data processing and fiscal structure before sales. Separate nonprofit mission and commercial activity with professional review. Test metering, quotas, IAM, audit logs, tenant isolation, export, provider failover and support before offering SLA.

## Public communication
Only publish reproducible, verified metrics with date and method on voce.life and LinkedIn Featured. Preserve the existing VOCE wordmark, typography, colors and layout. No unverified competitive claims. Initial budget: EUR 0 additional; paid execution requires separate approval.
