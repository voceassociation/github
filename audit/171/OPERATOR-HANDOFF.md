# ARGOS handoff for PR 171 | deployment on hold

Candidate `0f89de22c1e2cabbd96b746ee9c23d89d542aeee` on base `d7a5be47cb9424c27e443e773205d1ead2e52e3c`. Recheck both refs before use. This file does not authorize publication. A fresh GitHub review and signed ledger verdict are separate requirements.

## Immediate containment

An administrator must open https://github.com/voceassociation/github/settings/branches/new and set the pattern to main. Select Lock branch and Do not allow bypassing the above settings, then save. If an existing matching policy exists edit that policy instead. First confirm main reports protected. A lock prevents even approved merges. Keep it until an independently administered required status check is available. Do not treat the restart job as authorization.

For the permanent policy require PRs, at least one independent approval, dismissal on changes, approval of the latest reviewable push, strict required checks, no force push, no deletion and no bypass. Require the external ARGOS check from its pinned GitHub App, not Any source. The App must assess the latest head and base outside candidate code. Block stale responses. The external check must be installed before replacing the temporary lock. Never run candidate code with privileged runner secrets.

Cloudflare automatic deploy commands were suspended for github, voce-agent-federation and voce-compute-trial. Retain the hold. Restrict human/API deploy permissions and build tokens independently. Direct GitHub dispatch on the current main must also be disabled or its deployment secrets withheld before promotion. Keep the staging and production grants separate. Do not re-enable direct publication on merge.

## Protected host, independent operator only

Use an existing, separately controlled Linux host, a dedicated account, one persistent local disk, Python 3.12 and a maintained cryptography package. No network listener. No paid provisioning. Independently review the exact service.py and promote.py and install immutable copies outside any candidate workspace. Run as the same dedicated UID with umask 077. Provision an empty persistent directory with mode 0700, data files 0600. Initialize **once** on a new authority only, never on restart or recovery. Preserve the database across upgrades. Do not clone or roll it back. Loss of state requires revocation and reconciliation before resumption.

```sh
python3 /opt/argos/service.py init /var/lib/argos
python3 /opt/argos/service.py serve /var/lib/argos
```

Supervise the second command with restart on failure. The external attestor must independently supply the following, never based on a candidate assertion.

* public.pem with approved SPKI, and ledger/<immutable-commit>/verdicts/171/0f89de22c1e2cabbd96b746ee9c23d89d542aeee.json from the verified independent registry checkout.
* trust.json supplied atomically, fresh within 300 seconds, monotonic epoch on each update. The operator owns the current revocation feed. Stop authorization on any feed gap or suspected rollback. Fields are active (boolean), fingerprint (lowercase SHA256 SPKI DER), checked and validUntil (Unix seconds), epoch (positive integer), ledgerCommit, revokedKeys and revokedNonces (arrays), publisherSha256, release. Release fields are repository, pr, headSha, baseSha, scope, ci, target, artifactSha256. Require exact independent digest matches for at least two distinct successful runs including the deployable artifact. Only use a scope explicitly authorized for the target in the independent policy. No approved scope for #171 has been evidenced. Do not reuse durable-rotation-release.
* artifact with the exact approved bytes and publish (0700) with independently pinned digest. The publisher is an external trusted executable, not a candidate script. It receives the exact target, head and artifact SHA256 as arguments and bytes on stdin. It must validate the approved merge tree and current authorization and publish only those bytes to that one target. Do not inject credentials into a candidate build. Each additional promotion needs a separate signed grant.

```sh
python3 /opt/argos/promote.py verify /var/lib/argos
# Only after the protected merge and final release checks:
python3 /opt/argos/promote.py consume /var/lib/argos
```

Verification does not consume. A failed publish burns the nonce. Require a fresh decision, never reset the database. The test fixture publisher, key, ledger, scope and trust data are forbidden in production. Neither a protected host, GitHub App, attestation feed nor production publisher is provisioned by these commands.

## Verification after authorized promotion

Read active Worker versions and traffic percentages from Cloudflare. Match build artifact and version to the release receipt. Exercise initialize, notifications/initialized, tools/list and bounded public search/fetch on /mcp and /api/mcp. Check rejection cases, origin isolation and security headers. Record cold and reused HTTPS timing separately by region and compare only fresh BOTERNITY observations. Rollback must use an independently approved artifact and fresh authorization.
