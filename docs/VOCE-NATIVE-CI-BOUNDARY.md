# VOCE native CI and customer ARGOS boundary

Owner instruction: internal VOCE MCP, SDK and ecosystem development and release use native CI/CD, while ARGOS governs customer operations and is managed by the designated collaborators. Do not share credentials or customer data between these trust domains.

## Required main protection
Keep pull requests, one independent approval, dismissal of stale approvals, latest-push approval, conversation resolution, up-to-date branches, admin enforcement, force-push and deletion restrictions. Keep a required status check that runs on every PR. The new `voce-native-ci` is a read-only, offline baseline that tests MCP, SDK and several ecosystem modules, plus metadata. It complements existing component-specific security, dependency, live integration and release checks; it is not a comprehensive security certification or release authorization.

## Migration order
1. Run the new workflow in an existing reviewed branch. Confirm its exact job name and green status.
2. Authorized repository administrator adds `voce-native-ci` as a required status check, then explicitly migrates the legacy `hold-paths` requirement; never leave main without a required CI check. Keep independent review and all other protection settings.
3. For each VOCE-owned registry or deployment, set up the native scoped publisher with least privilege, environment protection where applicable, immutable artifact provenance, explicit release version and rollback. Registry-specific OIDC/trusted publishing or scoped credentials must be verified separately. Existing deny-only workflows are not re-enabled by this change.
4. The ARGOS collaborators maintain their own protected release workflows and customer policy/signature requirements. No customer secrets, protected release artifacts or ARGOS authority are moved into VOCE native CI.

Coordination: GitHub issue #61. No paid provider calls or production writes by native CI. This document and workflow are a migration candidate, not evidence that production deployment or branch-rule migration is complete.
