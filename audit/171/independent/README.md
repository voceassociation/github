# Independent operator staging only
No deployment from this repository. Copy after independent review to the custodian's protected environment. No public routes, no public write API, no authority row by default. Bind only to the trusted verifier. This storage component cannot validate Ed25519 or authenticate GitHub by itself. Never forward unverified user data. A separate protected attestor must maintain current authority and revocations atomically, enforce monotonic epochs, check the pinned key, scope and exact independently verified release and supply the matching release digest. Times are Unix milliseconds. Never reset storage. No authorization from a local test.

Run node test.mjs on Node 24 for local SQLite semantics only. Cloudflare integration and restart tests still required.

GitHub App under Romaineuillet: Checks write, Actions/Contents/Pull requests read, Metadata read by default. No administration, secrets, workflow write or deployments. Restrict installations to the expected repository ID and pinned installation. Do not issue success until an independent protected check has verified the signed decision. Use a separate GitHub App credential from the offline Ed25519 key.

[39 checks and 8 skips](../checks-0f89de22.md). [Three CPU model reviews of 0f89de22](https://github.com/voceassociation/github/actions/runs/50525346155) were advisory and did not cover this separate storage prototype.
