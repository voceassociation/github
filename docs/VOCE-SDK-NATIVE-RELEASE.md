# VOCE SDK native registry release

Internal VOCE SDK releases use GitHub Actions and registry-native Trusted Publishing. ARGOS is reserved for client governance; existing unrelated protected production and client publisher paths are unchanged.

## Protected setup (once, by authorized maintainers)

Keep the main branch rule, signed/approved merges, current required check and security CI. The existing `hold-paths` job retains legacy denial checks and validates the new, separately scoped native SDK workflow.

Configure these GitHub deployment environments in `voceassociation/github`:
- `sdk-npm`
- `sdk-pypi`

For each: deployment branches = protected branches only; at least one required reviewer, prevent self-review enabled. The workflow additionally limits execution to protected `main` of this exact repository. Do not store registry tokens. On a publish dispatch, preparation checks the environment policy using a read-only GitHub token before building anything.

Configure the npm Trusted Publisher for `voce-quantum-sdk` and PyPI Trusted Publisher for `voce-quantum` (pending publisher if the project has not been created). GitHub owner: `voceassociation`; repository: `github`; workflow filename: `voce-sdk-release.yml`; environment: respectively `sdk-npm` or `sdk-pypi`. Complete any registry-native authentication/maintainer confirmation. Verify that these exact identities are configured; do not use long-lived tokens to work around an OIDC failure.

Official documentation:
- https://docs.npmjs.com/trusted-publishers/
- https://docs.pypi.org/trusted-publishers/using-a-publisher/
- https://docs.github.com/en/rest/deployments/environments

## Release procedure

1. Merge the reviewed SDK and workflow through protected `main`, after applicable CI passes. Confirm that the merged commit is current `main` and that the relevant package versions have not already been published.
2. In Actions, select **VOCE SDK native registry release**, use `main`, set `expected_sha` to the exact merged commit, and choose npm, pypi, or both. Initial versions are 0.1.1 and 0.2.0; inputs must equal the source manifests. The default `publish=false` prepares artifacts only; for the intended actual release set `publish=true` once native environment protections and registry bindings are verified.
3. The read-only prepare jobs build from that exact SHA, check package identity and contents, and upload distributions with SHA-256 manifests. Review the run and its hashes before approving each protected environment. The publisher jobs have only OIDC write permission, download the artifacts from the same run, verify hashes, confirm immutable version availability, and publish with npm provenance or PyPI attestations. They never check out source.
4. Separate credential-free verify jobs install the exact published versions from the public registries, run smoke checks, and print the verified version. Record results and links in issue #61. A merge or prepared artifact is not proof of publication. If a release fails after upload, verify registry state before any new dispatch; do not overwrite or repeat an existing version.

The workflow is manually dispatched, does not publish on PR/push, and must not be used for MCP production or client deployments. No paid service is required for this workflow on the existing public repository, subject to GitHub's limits.
