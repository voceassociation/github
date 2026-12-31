# VOCE Quantum SDK security policy

## Scope and supported versions

This policy covers only the Apache-2.0 Quantum SDK source under quantum-sdk and the JavaScript package voce-quantum-sdk. The published JavaScript version is 0.1.0; the Python adapters in this repository are experimental source integrations. There is no guaranteed support or production SLA. Use the most recent explicitly released version; check the exact source SHA when using source snapshots. Other VOCE services and materials have their own scope and policies.

## Reporting a vulnerability

Do not report security-sensitive details in public GitHub issues. Contact the association at contact@voce.life with the subject [VOCE Quantum SDK SECURITY] and a short, non-sensitive summary, affected version and a reply address. First request confirmation of an appropriate confidential communication channel before sending technical details. Email delivery and encryption are not independently verified. Never send secrets, patient records or third-party personal information. Ordinary non-security defects can be reported at https://github.com/voceassociation/github/issues (identify quantum-sdk).

A useful report should identify the affected version or exact SHA, relevant environment, affected component, expected behavior, impact and a minimal synthetic reproduction. Avoid testing against live systems or other people’s data; no physical hardware execution without explicit authorization.

## Triage, remediation and coordinated disclosure

The maintainers aim to acknowledge reports within 14 calendar days. This is a target, not a historical performance claim. Triage the affected release and severity, reproduce in an isolated local environment, assess dependency impact, and maintain a restricted record without publishing confidential material. Coordinate a reasonable disclosure timeline with the reporter. Fix confirmed defects in a separate branch and add regression tests; medium/high severity issues should be prioritized promptly. If a CVE or equivalent identifier is applicable, record it in release notes after coordinated disclosure. Credit reporters only with consent.

## Release security gates

Before release, record the exact commit, CI logs, security scans, dependency inventory and artifact digest. Resolve confirmed exploitable findings before release or document and independently approve a narrowly scoped exception. Require independent review, signed/provenance-verified artifacts where applicable, and ARGOS approval; never bypass existing HOLD, branch protection or authorized publishing processes. Do not claim that these requirements have passed without evidence. Existing release credentials and permissions are unchanged.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SUPPORT.md](SUPPORT.md), [README.md](README.md), and the [OpenSSF progress record](https://www.bestpractices.dev/en/projects/18476/passing).
