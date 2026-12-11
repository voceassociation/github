"""Read the status of an existing VOCE Quafu hardware job; never submit."""
import json
import os
import sys

from voce_quafu_receipt import recover


STATUSES = frozenset({
    "Queued", "Running", "Finished", "PartiallyFinished", "Failed", "Cancelled"
})


def inspect(client, job_id, backend, shots):
    status = client.job(job_id).status()
    if status not in STATUSES:
        raise ValueError("Unrecognized provider job status")
    output = {"jobId": job_id, "backend": backend,
              "shotsRequested": shots, "status": status}
    if status not in ("Queued", "Running"):
        return output
    # Queue size is public device metadata, not a promise about this job's position.
    try:
        devices = client.devices()
    except Exception:
        devices = []
    if not isinstance(devices, (list, tuple)):
        return output
    for device in devices:
        if isinstance(device, dict) and device.get("name") == backend:
            queue = device.get("queue")
            if type(queue) is int and queue >= 0:
                output["deviceQueue"] = queue
            break
    return output


def main():
    previous_run = os.environ["PREVIOUS_RUN"]
    if not os.environ.get("QUAFU_API_KEY"):
        raise ValueError("QUAFU_API_KEY is required")
    job_id, backend, shots = recover(previous_run)
    import quafu
    client = quafu.Client(api_key=os.environ["QUAFU_API_KEY"])
    print(json.dumps(inspect(client, job_id, backend, shots), sort_keys=True))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Never echo provider error text, raw metadata, or credentials.
        print(f"Quafu status check failed ({type(exc).__name__}).", file=sys.stderr)
        sys.exit(1)
