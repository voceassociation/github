#!/usr/bin/env bash
# Offline comparison only. Run from audit checkout with two local git repositories.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
sourceRepo=$(cd "${1:?source checkout}" && pwd)
ledger=$(cd "${2:?ledger checkout}" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
base=65582ca3362ac35c84868002ffa06828fec53a16
candidate=bed95c08d23cc5549e6fabdb8fb23bb70ed802a1
authority=de5ea7e0ce7a794be95f266d84826648c3c03a93
git -C "$ledger" show "$authority:argos-public.pem/argos-public.pem" > public.pem
git -C "$sourceRepo" archive "$base" integrations/federation/argos-{ledger-reader,release-gate,verdict}{,.test}.mjs | tar -xf -
git -C "$sourceRepo" archive "$candidate" voce-public-mcp.mjs voce-search-vocabulary.mjs quantum-sdk/voce_quantum_eval.mjs scripts/voce_{network,agent_router}.mjs services/voce-platform/server.mjs tests/mcp-excellence-{auth,protocol,fuzz,vocabulary}.mjs | tar -xf -
for f in tests/*.mjs; do node "$f"; done
node --input-type=module -e 'import {assertArgosKey} from "./integrations/federation/argos-release-gate.mjs";import {readFileSync} from "node:fs";assertArgosKey(readFileSync("public.pem","utf8"))'
node --test integrations/federation/*.test.mjs
git apply --check "$here/runner-contract.patch"
git apply "$here/runner-contract.patch"
node --test integrations/federation/*.test.mjs
node --test "$here/consumer.test.mjs"
python3 "$here/../../tests/argos_fixture_171.py"
if ! git -C "$ledger" cat-file -e "$authority:verdicts/171/$candidate.json" 2>/dev/null; then
  echo "BLOCKED: no verdict for 171 in this ledger snapshot" >&2
  exit 1
fi
echo "NO RELEASE AUTHORITY: snapshot test only" >&2
exit 1
