# Changelog — voce-quantum-sdk

SDK-scoped history for `quantum-sdk/` and its npm distribution. Repository-wide history is separate.

## [0.1.1] — release candidate (not published yet)

### Added
- SDK contribution and regression-test requirements in `CONTRIBUTING.md`.
- Security reporting guidance in `SECURITY.md`.
- Node-native coverage command: `npm run test:coverage` (line, branch and function coverage; no added dependencies).
- Scoped JS syntax and coverage reporting in SDK CI; checkout does not persist credentials.

### Security hardening
- Bound CLI reads to 8192 bytes on a single opened regular-file descriptor; reject special files and extra arguments.
- Align JavaScript and Python graph bounds and reject inherited fields, malformed edge shapes and non-finite/overflowing circuit angles.
- Add negative regression tests, source-only coverage thresholds, exact-SHA checkout assertions and proposed static/advisory checks. Results must be verified in CI; this is not a published release.

### Verification
- [PR #178](https://github.com/voceassociation/github/pull/178) contains the proposed evidence improvements. Test evidence must correspond to the exact candidate SHA.
- Static analysis, dependency scanning and independent release review require separate verified evidence. ARGOS HOLD remains in effect; no merge or publication is authorised by this changelog.

## [0.1.0] — published npm JavaScript toolkit

See [npm version 0.1.0](https://www.npmjs.com/package/voce-quantum-sdk/v/0.1.0) for registry metadata.

### Added
- JavaScript gateway and evaluator for small local QAOA MaxCut evaluations and OpenQASM 2.0 circuit generation.
- Example input, JavaScript test suite in the source repository, and Apache-2.0 licence for the standalone SDK.
- Node.js 20 or newer; JavaScript reference uses built-in modules only. Python adapters and tests are source-only, outside the npm package allowlist.

### Scope
- Research and teaching toolkit; no hardware execution, clinical validation or quantum advantage is claimed by this SDK.
- This entry does not assert a vulnerability assessment or CVE fix. Report security concerns using `SECURITY.md`.

