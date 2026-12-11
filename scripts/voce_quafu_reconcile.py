"""Reconcile one existing Quafu Bell job without submitting or cancelling work.

The original successful main-branch submission run is the sole job selector.
"""
import hashlib
import json
import os
import sys

from voce_quafu_circuit import collect
from voce_quafu_receipt import recover
from voce_quafu_status import inspect


def reconcile(client, job_id, backend, shots):
    status = inspect(client, job_id, backend, shots)
    state = status["status"]
    if state in ("Queued", "Running"):
        return {**status, "collection": "pending"}
    if state in ("PartiallyFinished", "Failed", "Cancelled"):
        return {**status, "collection": "terminal_failure"}
    # Only a provider-confirmed Finished status may trigger result retrieval.
    measurement = collect(client, job_id, backend, shots)
    canonical = json.dumps(measurement, sort_keys=True, separators=(",", ":")).encode()
    return {**status, "collection": "complete", "measurement": measurement,
            "measurementSha256": hashlib.sha256(canonical).hexdigest()}


def main():
    if not os.environ.get("QUAFU_API_KEY"):
        raise ValueError("QUAFU_API_KEY is required")
    job_id, backend, shots = recover(os.environ["PREVIOUS_RUN"])
    import quafu
    client = quafu.Client(api_key=os.environ["QUAFU_API_KEY"])
    print(json.dumps(reconcile(client, job_id, backend, shots), sort_keys=True))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Provider and GitHub API errors can include credentials and request details.
        print(f"Quafu reconciliation failed ({type(exc).__name__}).", file=sys.stderr)
        sys.exit(1)
