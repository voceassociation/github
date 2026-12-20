# ARGOS release ledger (isolated draft)

Dedicated SQLite Durable Object namespace, no public Worker route or preview URL. The class accepts only a cryptographically verified, fully bound authorization and atomically consumes each receipt ID in a Durable Object storage transaction. Audit records are written in the same transaction. Duplicate consumption is rejected after restarts because receipt records are stored in SQLite-backed Durable Object storage.

This service is intentionally not bound into the federation or site Worker. A future protected deployment workflow must be granted a narrowly scoped Cloudflare token for this Worker only. The existing deployment token must not have permission to alter this ledger or its authority configuration. Cloudflare account admins remain able to change infrastructure; enforce separation at account/token/approval level and independently audit it.

No public endpoint is configured. The draft is not deployed. Tests currently validate fail-closed behavior and transactional duplicate exclusion with a test double; Cloudflare local emulator restart and network fault tests are still required before activation. Free-plan eligibility is not a zero-cost guarantee: quotas and current account plan must be verified in the Cloudflare dashboard before deployment.
