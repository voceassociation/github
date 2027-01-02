# VOCE global commercial pilot — business and technology pre-audit
Status: DRAFT / ARGOS HOLD. Proposed pricing in EUR, illustrative only, excluding tax; not an offer to purchase. Zero incremental spend. No live settlement, service activation or vendor endorsement.

## Business
| Service | Proposed pricing unit | Initial customer | Critical blocker |
|---|---|---|---|
| Companion | €15/month | individual adults | functional product, privacy/safety, cost caps |
| Intelligence API | €50/1,000 requests | developers | model benchmarks, API SLA, unit cost |
| Compute | €99/scoped CPU mission | SME research | payment verified by operator; GPU/QPU require independent capacity proof |
| Predictive | €500/month/institution | research institution | validated purpose, governance, clinical validation if applicable |
| Academy | €49/paid training seat | professionals | faculty approval, delivery costs; free courses remain free |
| Agent Network | negotiated referral fee | partners | signed transparent agreements, no invented active agents |

Prices and 60% contribution-margin target are hypotheses requiring management approval. Contribution excludes fixed costs, taxes, refunds, FX unless entered as variable costs or fees. Sample: 1,000 paid Companion months × €15 = €15,000 gross; assumed delivery cost €3,000 + fees €1,500 = €10,500 contribution (70%); not a forecast or net profit. Track paid conversion, churn, CAC, cost per active user, refunds and actual gross contribution before scaling.
Prioritize manually quoted CPU pilots and approved professional education; Companion/API after functional, privacy and cost gates; predictive and network after partner/legal review. Differentiate by useful multilingual tools, user-controlled memory, routing transparency, interoperability, accessible design, and evidence rather than claiming superiority to EverAI without comparison tests.
## International checkout
No live integration here. APOP/UPI/Alipay+ require provider acceptance, eligible business entity, settlement and currency, refund and reconciliation tests. Confirm merchant country, KYC, tax, data handling, consumer protections and provider terms in each target market. Merchant identity and revenue recipient must be approved; keep association/business accounts separate. Phase EU/UK, then other supported markets, based on actual eligibility. No worldwide availability claim.
Existing `services/voce-compute-cloudflare/README.md` documents manual invoice verification before operator trial, no automatic entitlement, one shared deterministic CPU runtime with 800 configured slots (not 800 live external agents). Rotate the trial credential before commercial access. Do not run operator jobs against unverified payment. PR #179 payment sandbox is a separate non-settlement path.
## Technical and external audit
Run `node --test services/voce-commercial-pilot/catalog.test.mjs`. Quote is pure local arithmetic, no vendor calls, checkout, storage or entitlement. Model usage must have verified pricing, data handling, explicit budget authorization, capped token/requests and failure semantics before execution. Require independent review of exact commit, evidence of real service capacity, invoice/settlement, duplicate/refund/failure tests, security rotation, and a signed ARGOS release decision. This module cannot activate payment even with a passed-in approval. No customer data or credentials in model prompts.
Existing Qwen/Z.ai reviewer files are not proof of a review of this project. For each named reviewer, submit this public synthetic catalog and tests only, requesting structured findings (severity, file/line, rationale, reproducible test, recommended fix), log model identity/date/exact SHA and cost evidence. Qwen: routing/cost; Z.ai: adversarial/fail-closed; Kimi: regional economics/localization; IBM: capacity/governance; Mistral: EU/multilingual portability; Claude: code and commercial challenge. All six NOT_EXECUTED until actual attributable results are obtained. No provider calls on a chargeable plan without approval. No claims of vendor partnership or approval.
