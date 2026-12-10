#!/usr/bin/env python3
"""Read-only provider access check for VOCE Quantique.

No circuit is submitted. Credentials are read from environment variables and
are never printed or written by this program.
"""
import argparse
import json
import os
import sys


def ibm_probe():
    token = os.environ.get("IBM_QUANTUM_API_KEY")
    if not token:
        raise ValueError("IBM_QUANTUM_API_KEY is required")
    from qiskit_ibm_runtime import QiskitRuntimeService

    service = QiskitRuntimeService(
        channel="ibm_quantum_platform",
        token=token,
        plans_preference=["open"],
        region="us-east",
    )
    backends = service.backends()
    return {
        "provider": "ibm-quantum-open",
        "status": "authenticated-read-only",
        "accessibleBackendCount": len(backends),
        "cloudJobsSubmitted": 0,
    }


def quafu_probe():
    key = os.environ.get("QUAFU_API_KEY")
    if not key:
        raise ValueError("QUAFU_API_KEY is required")
    import quafu

    client = quafu.Client(api_key=key)
    client.whoami()
    quota = client.stats().get("quota", {}).get("real")
    if not isinstance(quota, dict) or any(
        isinstance(quota.get(field), bool) or
        not isinstance(quota.get(field), (int, float)) or
        quota[field] < 0
        for field in ("remaining", "used", "hard_limit")
    ):
        raise RuntimeError("QUAFU real-device quota unavailable")
    return {
        "provider": "quafu",
        "status": "authenticated-read-only",
        "realDeviceQuota": {
            field: quota.get(field)
            for field in ("remaining", "hard_limit", "used", "resets_at")
        },
        "cloudJobsSubmitted": 0,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("provider", choices=("ibm", "quafu"))
    args = parser.parse_args()
    try:
        result = ibm_probe() if args.provider == "ibm" else quafu_probe()
    except (ValueError, ImportError) as exc:
        print(json.dumps({"provider": args.provider, "status": "not-connected", "reason": str(exc)}))
        return 2
    except Exception as exc:
        # Provider SDK exceptions may contain URLs or request details. Never
        # print their messages because they may include account information.
        print(json.dumps({"provider": args.provider, "status": "probe-failed", "errorType": type(exc).__name__}))
        return 1
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
