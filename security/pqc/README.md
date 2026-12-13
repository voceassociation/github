# VOCE post-quantum security pilot

Uses OpenSSL >= 3.5, not custom cryptography. ML-KEM-768 (FIPS 203) for key establishment; ML-DSA-65 (FIPS 204) for routine signatures; SLH-DSA-SHA2-192s (FIPS 205) for independent long-lived signatures.

Run python3 security/pqc/voce_pqc.py on a supported runtime. CI tests use ephemeral synthetic keys and messages only. No secrets or patient data may enter this repository, logs or CI. This adapter is not a complete secure communication protocol, not a Cloudflare Workers deployment, and not a FIPS 140-3 validated module claim.

## Migration gates
1. Inventory TLS, OIDC, API, agent identity, signing and data-at-rest boundaries. Retain current authentication and encryption; do not replace protocols with raw KEM.
2. Stage hybrid TLS using supported platform configuration and verify actual negotiated group. For agent manifests and release evidence, define canonical signed bytes, algorithm identifiers, trusted key IDs, rotation and replay protection. Require independent verification and fail closed.
3. Keep production keys in approved protected storage; never commit keys. Obtain authorization and validate interoperability, known-answer vectors, performance, rollback and key lifecycle before live use. The sample adapter is restricted to synthetic tests until these gates pass.
4. ARGOS independently records source commit, CI run, implementation and protocol evidence, deployment ID, live positive/negative probes and remaining gaps. Report separately: code, functional tests, standards conformance, production, module certification.
5. Do not add paid services or expand existing CI quota without authorization.

References: https://csrc.nist.gov/Projects/Post-Quantum-Cryptography and https://docs.openssl.org/3.5/man7/.
