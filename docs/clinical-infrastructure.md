# VOCE Clinical Infrastructure

Phase 0: synthetic research and professional education only. No patient data, diagnosis, treatment recommendations, clinical device control or external inference. Public MCP remains unchanged. Proposed portal /clinical requires separate authentication and deployment approval; this document does not activate it.

## Governance
Alma-Theodora Stancu: proposed clinical and scientific lead. Grégory Rouleaud: proposed art therapy and rehabilitation workstream. Physicians: institution-authorized professional accounts. Roles require confirmation, verified identity, qualifications where relevant, and institution approval. ARGOS independently reviews evidence, never grants itself privileges.

## Architecture
Separate private origin, identity provider with MFA, tenant-scoped authorization, least privilege, revocation, audit events without patient content, separate secrets and storage, deny-by-default egress. Public MCP cannot access clinical resources. FHIR/DICOM/IHE adapters initially synthetic only. CPU local baseline; GPU/QPU research adapters disabled until evidence and budget approval. No automatic clinical actions.

## Release gates
1. Synthetic-only access and negative tests.
2. Tenant isolation, authentication, revocation, audit, threat model and recovery tests.
3. Independent ARGOS review of exact SHA, CI, artifact and deployment; protected release.
4. Institution approval, data protection impact assessment, applicable local law, contracts, clinical validation and regulatory assessment before any patient data or clinical use.
5. Human oversight, incident response, rollback, backup restore, accessibility and language review.

No new paid infrastructure or external provider calls in phase 0. No clinical readiness claim. No patient data in public GitHub, telemetry or prompts.
