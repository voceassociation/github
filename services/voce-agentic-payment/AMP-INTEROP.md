# AMP reference interop — 2026-12-23

Upstream: https://github.com/ant-intl/AMP/tree/a4fe50c74a8071c0714d410fbc53106b57e25378 (Ant International official public sample, exact commit pinned).

Executed upstream SearchCatalogAction and CreateCheckoutAction over real loopback HTTP against a VOCE demo merchant. Three synthetic SKUs, SDK-side budget check, server-side price and quantity validation, and payment denial. Test results do not prove native mandate chain, payment token, KYA, partner certification, provider sandbox access or live settlement. This separate reference harness does not change the Phase 1 gateway, deploy a service, or activate an entitlement. USD prices are synthetic; the upstream example assumes USD. Synthetic checkout IDs are ephemeral, not payable.

Run with Python 3.12 and httpx 0.28.1, upstream checkout at exact commit, AMP_UPSTREAM_DIR set to that checkout, then python services/voce-agentic-payment/amp_reference_test.py. The test restricts httpx to the locally bound server and disables proxies/redirects solely for loopback.

## External onboarding blockers

- AMP: developer center account/business-partner onboarding, merchant/acquirer sandbox access, native L1/L2/L3 SD-JWT integration. Official developer guide: https://docs.alipayplus.com/alipayplus/alipayplus/ams_oc/adpud
- APOP: request native developer specification, test merchant profile and sandbox credentials from UnionPay International. Official business contact directory: https://www.unionpayintl.com/wap/en/aboutUs/companyProfile/contactUs/
- UPI: NPCI requires an acquiring bank for merchant payment acceptance. For cross-border eligibility, contact NPCI International / local acquirer. Official FAQ: https://www.npci.org.in/what-we-do/upi/faqs and https://www.nipl.com/

No partner enrollment has been confirmed. Do not put credentials in Git or chat; provision via authorized secret storage only after actual partner approval. No accepting commercial terms, funding wallets, or live financial activity before independent ARGOS review and explicit authorization.
