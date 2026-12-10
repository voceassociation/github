"""Recover an existing Bell submission receipt from the original GitHub Actions job."""
import json
import os
import re
import subprocess
import sys


REPOSITORY = "voceassociation/github"
WORKFLOW = ".github/workflows/voce-quafu-circuit.yml"
STEP = "Submit one Bell circuit"
COMMAND_HEADER = '##[group]Run python scripts/voce_quafu_circuit.py submit --name "VOCE Bell ${GITHUB_RUN_ID}"'
TIMESTAMP = re.compile(r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z ")


def api(path):
    return subprocess.check_output(
        ["gh", "api", "--allow-escape-sequences", f"repos/{REPOSITORY}/actions/{path}"],
        text=True, encoding="utf-8", timeout=60,
    )


def from_log(log):
    # Runner command metadata ends immediately before the submitted program's output.
    lines = [TIMESTAMP.sub("", line, count=1) for line in log.splitlines()]
    if lines.count(COMMAND_HEADER) != 1:
        raise ValueError("Expected a single original submission command")
    section = []
    for line in lines[lines.index(COMMAND_HEADER) + 1:]:
        if line.startswith(("##[group]", "Post job cleanup.")):
            break
        section.append(line)
    if "##[endgroup]" not in section:
        raise ValueError("Submission command metadata incomplete")
    output = section[section.index("##[endgroup]") + 1:]
    matches = [line for line in output if line.startswith("{")]
    if len(matches) != 1:
        raise ValueError("Expected one submission receipt")

    # Parse pairs first to reject duplicate keys, including values otherwise overwritten.
    pairs = json.loads(matches[0], object_pairs_hook=list)
    if len(pairs) != 3:
        raise ValueError("Malformed submission receipt")
    receipt = dict(pairs)
    if set(receipt) != {"jobId", "backend", "shotsRequested"}:
        raise ValueError("Unexpected submission fields")
    job_id, backend, shots = receipt["jobId"], receipt["backend"], receipt["shotsRequested"]
    if not isinstance(job_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,160}", job_id):
        raise ValueError("Invalid Quafu job ID")
    if not isinstance(backend, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,79}", backend):
        raise ValueError("Invalid device name")
    if type(shots) is not int or not 1 <= shots <= 1024:
        raise ValueError("Invalid shot limit")
    return job_id, backend, shots


def recover(run_id):
    if not re.fullmatch(r"[1-9][0-9]{0,19}", run_id):
        raise ValueError("Expected a decimal workflow run ID")
    run = json.loads(api(f"runs/{run_id}"))
    if (run["id"] != int(run_id) or run["path"] != WORKFLOW
            or run["head_branch"] != "main" or run["event"] != "workflow_dispatch"
            or run["head_repository"]["full_name"] != REPOSITORY):
        raise ValueError("Run does not match the main-branch hardware workflow")
    jobs = json.loads(api(f"runs/{run_id}/attempts/1/jobs?per_page=100"))["jobs"]
    candidates = [job for job in jobs if job["name"] == "submit"]
    if len(candidates) != 1:
        raise ValueError("Original submission job missing or ambiguous")
    job = candidates[0]
    if (job["run_id"] != int(run_id) or job["run_attempt"] != 1
            or job["conclusion"] != "success" or job["head_sha"] != run["head_sha"]):
        raise ValueError("Original submission job did not succeed")
    steps = [step for step in job["steps"] if step["name"] == STEP]
    if len(steps) != 1 or steps[0]["conclusion"] != "success":
        raise ValueError("Original submission step did not succeed")
    if type(job["id"]) is not int or job["id"] <= 0:
        raise ValueError("Invalid GitHub job ID")
    return from_log(api(f"jobs/{job['id']}/logs"))


def main():
    if os.environ.get("REQUESTED_BACKEND"):
        raise ValueError("The original receipt determines the backend on recovery")
    job_id, backend, shots = recover(os.environ["PREVIOUS_RUN"])
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        output.write(f"job_id={job_id}\nbackend={backend}\nshots={shots}\n")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # GitHub logs are untrusted input. Never relay source lines or raw API errors.
        sys.exit(f"Quafu receipt recovery failed ({type(exc).__name__}).")
