# VOCE Agentic Payment Gateway — Phase 1

Status: **offline synthetic sandbox only; ARGOS HOLD; no spend, settlement, provider connection, or customer entitlement.** This is a new reference implementation, not a deployed service, provider sandbox, certification, or protocol-conformance claim. No existing production route or payment process is changed.

## Run

Node.js 22+; no packages or secrets required.

    node --test services/voce-agentic-payment/gateway.test.mjs

The six route identifiers map to intended adapter boundaries, not native provider payloads. A server-generated synthetic quote binds the agent, service, rail, amount (integer minor units), currency, expiry and single-use nonce to an Ed25519-signed local test mandate. The consent key is generated only for tests; it does not prove legal or human consent. The module rejects altered quotes, unknown routes, invalid signatures, expiration, replay and key conflicts. Exact retries return the original simulated receipt. No network activity occurs. Prices and EUR currency are synthetic placeholders, not actual VOCE pricing or provider currency support. Receipts and nonce storage are process-local and non-durable; this is deliberately unsuitable for a multi-instance or production service.

| Target | Role | Integration / acceptance still required |
|---|---|---|
| AMP | Ant International mobile agentic payments | Official spec and adapter, KYA, merchant/partner onboarding, provider sandbox |
| APOP | UnionPay agent identity/intent/payment authorisation framework | UnionPay technical onboarding, native intent and authorization mapping, sandbox |
| UPI | NPCI payment rail, not an interchangeable agent protocol | Eligible PSP/acquirer, native UPI flows and explicit user action where required, provider testing |
| AP2 | Google agent payment authorization | Version-pinned native mandate verification and roles; conformance tests |
| ACP | Agentic Commerce checkout | Native checkout lifecycle and merchant/PSP integration |
| x402 | HTTP-based payment negotiation | Network and asset selection, facilitator verification, settlement/replay tests |

References for next-stage implementation: [Ant AMP](https://www.ant-intl.com/en/news/detail/ant-internationals-agentic-mobile-protocol-rolls-out-globally-with-wallets-acquirers-initiating-collaboration-on-kya-interoperability-framework-with-mastercard-and-visa/), [UnionPay APOP](https://www.prnewswire.com/in/news-releases/unionpay-launches-agentic-payment-open-protocol-framework-building-an-open-trusted-smart-payment-ecosystem-302733555.html), [NPCI UPI Circle circular](https://www.npci.org.in/uploads/UPI_OC_No_201_B_FY_2025_26_Addendum_to_NPCI_UPI_2024_25_OC_201_Introduction_of_Io_T_devices_software_on_UPI_Circle_09ec83c893.pdf), [AP2 specification](https://github.com/google-agentic-commerce/AP2/blob/main/docs/ap2/specification.md).

## Release gates (all pending)

1. Select authorized merchant/payment-provider relationships, actual offer and quote currencies; no assumption that VOCE is a licensed payment intermediary. Obtain provider technical contracts and sandbox credentials.
2. Implement protocol-specific mappings and real consent evidence, identity and revocation, provider authentication, signed callbacks, amount/currency binding, disputes and refunds. Avoid storing raw payment credentials.
3. Use transactional persistent ledger for idempotency, nonce claims, cumulative spend limits, settlement reconciliation and entitlement gating. Test concurrency, restarts, partial failures and key rotation. Assess applicable compliance and data protection duties with providers.
4. Independently validate artifact SHA, threat model and evidence through ARGOS. Retain HOLD until explicit production approval. A local receipt is never proof of payment.
5. Only after these gates, execute approved end-to-end provider sandbox flow and separately authorize live settlement. No paid service, account, token or provider enrollment is provisioned by this PR.

This change does not claim post-quantum payment signatures; Ed25519 is classical and used solely in the synthetic reference model.
