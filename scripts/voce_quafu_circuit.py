"""Submit one synthetic Bell circuit and retrieve its measurements from Quafu."""
import argparse
import json
import os
import re
import sys


BELL = """OPENQASM 2.0;
include "qelib1.inc";
qreg q[2];
creg c[2];
h q[0];
cx q[0],q[1];
measure q[0] -> c[0];
measure q[1] -> c[1];
"""
MAX_SHOTS = 1024


def select_device(devices, target=None):
    candidates = []
    for device in devices:
        limits = device.get("limits") or {}
        if (device.get("kind"), device.get("paradigm"), device.get("status"),
                limits.get("method")) != ("real", "gate", "online", "hardware"):
            continue
        width = device.get("n_qubits")
        name = device.get("name")
        if target is not None and name != target:
            continue
        if type(width) is not int or width < 2 or not isinstance(name, str) or not name.isprintable():
            continue
        minimum, maximum, step = (limits.get(k) for k in ("min_shots", "max_shots", "shots_step"))
        if any(type(n) is not int or n <= 0 for n in (minimum, maximum, step)):
            continue
        shots = ((minimum + step - 1) // step) * step
        if shots <= min(maximum, MAX_SHOTS):
            queue = device.get("queue")
            queued = queue if type(queue) is int and queue >= 0 else float("inf")
            candidates.append((shots, queued, name))
    if not candidates:
        raise ValueError("No online hardware meets the Bell circuit limits")
    shots, _, name = min(candidates)
    return name, shots


def submit(client, name, target=None):
    quota = client.stats().get("quota", {}).get("real", {})
    remaining, used, cap = (quota.get(k) for k in ("remaining", "used", "hard_limit"))
    if (any(type(n) is not int for n in (remaining, used, cap))
            or remaining < 1 or not 0 <= used < cap):
        raise ValueError("No verified normal real-device quota available")
    backend, shots = select_device(client.devices(), target)
    job = client.submit(BELL, target=backend, shots=shots, compiler="qiskit", name=name)
    if not isinstance(job.id, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,160}", job.id):
        raise ValueError("Submission receipt unavailable; inspect My jobs before any new submission")
    return job.id, backend, shots


class CircuitTaskFailure(ValueError):
    """Only structured, public diagnostic fields from a failed task."""

    def __init__(self, result):
        error = result.error if isinstance(result.error, dict) else {}
        stage = error.get("stage")
        category = error.get("category")
        retryable = error.get("retryable")
        status = result.status
        known_stages = ("precheck", "dispatch", "hardware", "collect", "dispatcher")
        diagnostic = {
            "status": status if status in ("Failed", "Cancelled") else "unknown",
            "category": category if isinstance(category, str) and re.fullmatch(
                r"(?:precheck|runtime|dispatch|hardware|collect|dispatcher|compile)\.[a-z][A-Za-z]{0,47}",
                category,
            ) else None,
            "stage": stage if stage in known_stages else None,
            "retryable": retryable if type(retryable) is bool else None,
        }
        # Never echo the provider's free-text detail, vars, raw result or exception.
        if diagnostic["category"] == "runtime.deviceUnavailable":
            diagnostic["explanation"] = "The provider reported that the device was unavailable."
        super().__init__(json.dumps(diagnostic, sort_keys=True))


def collect(client, job_id, backend, shots):
    results = client.job(job_id).results(timeout=600)
    if len(results) != 1:
        raise ValueError("Expected exactly one circuit result")
    result = results[0]
    if not result.ok:
        raise CircuitTaskFailure(result)
    counts = result.counts
    returned = result.shots_returned
    if result.backend != backend or result.target != backend:
        raise ValueError("Completed task does not match the requested device")
    if (type(shots) is not int or not 1 <= shots <= MAX_SHOTS
            or type(result.shots_requested) is not int or result.shots_requested != shots
            or type(returned) is not int or not 0 < returned <= shots):
        raise ValueError("Invalid shot totals")
    if (not isinstance(counts, dict) or not counts
            or any(k not in ("00", "01", "10", "11") or type(v) is not int or v < 0
                   for k, v in counts.items()) or sum(counts.values()) != returned):
        raise ValueError("Invalid two-bit measurement counts")
    return {"jobId": job_id, "backend": backend, "shotsRequested": shots,
            "shotsReturned": returned, "counts": counts}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    send = commands.add_parser("submit")
    send.add_argument("--name", default="VOCE Bell circuit")
    fetch = commands.add_parser("collect")
    fetch.add_argument("job_id")
    fetch.add_argument("backend")
    fetch.add_argument("shots", type=int)
    args = parser.parse_args()
    if not os.environ.get("QUAFU_API_KEY"):
        parser.exit(2, "QUAFU_API_KEY is required\n")
    import quafu
    client = quafu.Client(api_key=os.environ["QUAFU_API_KEY"])
    if args.command == "collect":
        print(json.dumps(collect(client, args.job_id, args.backend, args.shots)))
        return
    if os.environ.get("GITHUB_RUN_ATTEMPT", "1") != "1":
        parser.exit(2, "Submission disabled on rerun. Recover the original receipt instead.\n")
    job_id, backend, shots = submit(client, args.name, os.environ.get("QUAFU_TARGET") or None)
    print(json.dumps({"jobId": job_id, "backend": backend, "shotsRequested": shots}), flush=True)
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            output.write(f"job_id={job_id}\nbackend={backend}\nshots={shots}\n")


if __name__ == "__main__":
    try:
        main()
    except CircuitTaskFailure as exc:
        print(f"Quafu circuit failed: {exc}", file=sys.stderr)
        sys.exit(1)
    except Exception as exc:
        # Provider exceptions may include private request details.
        print(f"Quafu operation failed ({type(exc).__name__}).", file=sys.stderr)
        sys.exit(1)
