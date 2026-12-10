# VOCE PULSE — directive acknowledgement control

Implemented 10 December 2026. The common regional coordinator injects the exact UTF-8 universal directive into the local worker's system message for each `run` call. A fresh 128-bit random challenge and the SHA-256 of the directive are included. The Python runner hashes the actual request body, checks the first reply line for the exact challenge and directive digest, and returns a structured `directiveReceipt` alongside the draft. The challenge line is removed from matching drafts.

A matching reply establishes transport-level acknowledgement for that request to the operator's loopback endpoint. It does not cryptographically authenticate a particular model, prove instruction adherence, execution of a real assignment, a persistent regional deployment, or external impact. A failed or missing acknowledgement leaves the output unconfirmed. Insufficient context or unavailable workers must be reported, not silently truncated or claimed active.

## Control report

The existing hourly PULSE workflow produces `voce-directive-control.json` in its existing artifact, with 800 configured slots, the current directive digest and status per slot. The public runner probes one slot per cohort using a synthetic HTTP fixture, plus a negative acknowledgement case; fixture receipts never count as actual agents.

Operators can run:

```sh
python3 scripts/voce_directive_control.py --probe
python3 scripts/voce_directive_control.py --receipts /private/operator-receipts.json --output /private/control-report.json
```

The private input is a JSON array of receipts or full runner results from authorised hosts. Validate current directive digest, slot/language, freshness (24 hours), challenge shape and payload/response hashes. Deduplicate by latest observed receipt per slot. Reject stale, outdated, malformed and synthetic evidence. Imported receipts are operator-reported, unsigned and unattested, not independently verified. No private inputs should be committed or uploaded to a public artifact. The public workflow has no access to private operator receipts, so actual acknowledgement and execution counts remain unknown until authorised collection and independent evidence are available.

Independent execution evidence and real-world impact must be reviewed separately. No new recurring automation, paid compute, or public publication path is introduced. The 157 countries remain a target, not verified coverage.
