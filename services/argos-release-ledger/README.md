# ARGOS release ledger (isolated draft)

Dedicated SQLite Durable Object namespace, no public Worker route or preview URL. The class validates a fully bound test-only signed authorization and atomically consumes each receipt ID and records an audit event. Duplicate consumption is rejected after complete Wrangler restart. The candidate protected-pipeline module invokes this consumer in the actual local Workers runtime, hashes artifact bytes and checks the returned consumption record before a test publisher callback. No real publisher or production authority is configured. The v1 schema refuses any environment other than local-test.

Do not deploy this draft or bind it into the public site or federation. The independent publisher and authority require separate custody, a dual-signature production contract, verified exclusive permissions, and free-plan quota confirmation. See docs/ARGOS-PROTECTED-RELEASE.md and docs/ARGOS-QUEUE-INTEGRATION.md.
