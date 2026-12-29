# Internal VOCE website review

This procedure covers the three public Intelligence HTML pages on voce.life.
It prepares evidence for independent review under the
[native CI boundary](VOCE-NATIVE-CI-BOUNDARY.md). It grants no deployment
access. Customer ARGOS policy, signing, release and rollback remain separate.
No change to the existing protected publisher, branch rules or runtime rights.

## Prepare and review

1. Review the diff and CI on the current merge candidate. After merge, use the
   exact protected main commit. Reproduce with
   `python3 scripts/voce_site_review.py --prepare /tmp/site-review.zip`
   in a clean checkout, using a new output name. Confirm the recorded commit
   against the expected revision from GitHub. PR jobs may build a test merge.
2. The read-only CI step compares two ZIPs and logs the commit, per-file
   SHA-256 values and archive digest. Confirm independently that the candidate
   and the approved page hashes match. A digest alone cannot prove approval.
   The ZIP is a review input, never a complete Cloudflare assets inventory.
3. No service code, model configuration, operator endpoints or client data
   belongs in this package. PR #200 requires its own independent disposition
   and runtime evidence. Its merge and activation cannot be inferred from site CI.

## Production acceptance

Use a separately reviewed, scoped publisher only. Require a protected production
environment, independent review without self-approval, proven zero additional
cost, an exact baseline deployment and rollback version, and explicit
authorization of the final artifact. Reject stale baselines. Verify the full
inventory outside these three pages is unchanged, including Worker code,
bindings, schedules, routes and other assets. Do not replace the site with this
ZIP, deploy the repository root or reuse a different release's authorization.
Stop if the publisher, inventory or rollback cannot be verified.

Capture the three canonical responses before and after activation. From a clean
temporary directory, with the repository root in REPO, run

```sh
set -eu
mkdir -p fr it
for p in intelligence fr/intelligence it/intelligence; do
  status=$(curl --proto '=https' -fsS --max-time 20 -o "$p.html" -w '%{http_code}' "https://voce.life/$p")
  test "$status" = 200
done
python3 "$REPO/scripts/voce_site_review.py" --rendered .
```

A pre-release comparison can fail when the new pages are absent. After release
require all three checks, the expected Cloudflare version and unchanged adjacent
services. The HTML check tests selected public markers, not byte identity, as
the Worker transforms responses. On failure stop promotion, record the observed
version and use the separately authorized rollback procedure. Verify the prior
version and responses again. Never infer external indexing from an HTTP check.
