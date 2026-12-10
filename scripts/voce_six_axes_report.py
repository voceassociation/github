"""Build a read-only six-axis ARGOS/PULSE evidence report from bounded repo data."""
import json
import pathlib
import re
import sys


AXES = frozenset({"world_models_spatial", "edge_federated", "post_quantum_crypto",
                  "knowledge_graph", "scientific_discovery", "self_healing"})
STAGES = frozenset({"offline_demo", "inventory_only", "read_only_prototype",
                    "manual_read_only_reconciliation"})
EVIDENCE_KINDS = frozenset({"merged_source", "main_ci", "main_run", "standard"})
SAFE_GITHUB = re.compile(r"https://github\.com/voceassociation/github/(?:pull|actions/runs)/[1-9][0-9]*$")
NIST = "https://csrc.nist.gov/projects/post-quantum-cryptography/publications"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def build(root, state):
    if set(state) != {"schemaVersion", "asOf", "scope", "axes", "argos", "pulse"}:
        raise ValueError("Unexpected report field")
    if state.get("schemaVersion") != 1 or len(state.get("axes", [])) != 6:
        raise ValueError("Expected six axes at schema version one")
    if {axis.get("id") for axis in state["axes"]} != AXES:
        raise ValueError("Six-axis IDs are missing, repeated or unrecognized")
    if set(state["argos"]) != {"frameworkPath", "cycleReferences", "independentAuditCompleted"} or set(state["pulse"]) != {"registryPath", "verifiedAgentCount", "verifiedCountryCount", "note"}:
        raise ValueError("Unexpected assurance or PULSE field")
    if any(state.get("argos", {}).get(k) is not False for k in ("independentAuditCompleted",)):
        raise ValueError("ARGOS audit requires independent runtime evidence")
    if state["argos"]["frameworkPath"] != "data/argos-assurance.json" or state["pulse"]["registryPath"] != "pulse/registry.json":
        raise ValueError("Unknown source path")
    framework = read_json(root / state["argos"]["frameworkPath"])
    cycle_ids = {entry["id"] for entry in framework["assurance_cycle"]}
    if not set(state["argos"]["cycleReferences"]) <= cycle_ids:
        raise ValueError("Unknown ARGOS cycle reference")
    registry = read_json(root / state["pulse"]["registryPath"])
    if state["pulse"]["verifiedAgentCount"] is not None or state["pulse"]["verifiedCountryCount"] is not None:
        raise ValueError("PULSE active counts require separate verification")
    for axis in state["axes"]:
        if not set(axis) <= {"id", "label", "stage", "deploymentVerified", "agentIntegrationVerified", "sourcePaths", "evidence", "observation", "limit"}:
            raise ValueError("Unexpected axis field")
        if axis.get("stage") not in STAGES or axis.get("deploymentVerified") is not False:
            raise ValueError("Deployment claim lacks verification")
        if axis.get("agentIntegrationVerified") is not False or not axis.get("evidence"):
            raise ValueError("Agent or evidence claim lacks verification")
        for name in axis["sourcePaths"]:
            path = pathlib.PurePosixPath(name)
            if path.is_absolute() or ".." in path.parts or not (root.joinpath(*path.parts)).is_file():
                raise ValueError("Source evidence missing or unsafe")
        for evidence in axis["evidence"]:
            if set(evidence) != {"kind", "url"}:
                raise ValueError("Unexpected evidence field")
            url = evidence.get("url", "")
            if evidence.get("kind") not in EVIDENCE_KINDS or not (SAFE_GITHUB.fullmatch(url) or url == NIST):
                raise ValueError("Unapproved evidence link")
            if evidence["kind"] == "standard" and url != NIST:
                raise ValueError("Incorrect standards source")
        observed = axis.get("observation", {})
        if not set(observed) <= {"kind", "filesScanned", "candidateCount", "runtimeVerified", "pqcDeployed", "runId", "observedAtLocal", "jobId", "status", "deviceQueue", "shotsRequested", "collection"}:
            raise ValueError("Unexpected observation field")
        if observed.get("kind") == "historical_provider_status":
            if observed.get("status") not in {"Queued", "Running", "Finished", "PartiallyFinished", "Failed", "Cancelled"}:
                raise ValueError("Unknown historical provider status")
            if not any(e["kind"] == "main_run" and e["url"].endswith("/" + str(observed.get("runId")))
                       for e in axis["evidence"]):
                raise ValueError("Historical observation has no matching run")
        if axis["id"] == "post_quantum_crypto":
            if observed.get("pqcDeployed") is not False or observed.get("runtimeVerified") is not False:
                raise ValueError("Source inventory is not runtime cryptography verification")
    output = json.loads(json.dumps(state))
    output["pulse"]["targetAgentSlots"] = registry["targets"]["agents"]
    output["pulse"]["registeredAgentRecords"] = len(registry["agents"])
    output["pulse"]["verifiedAgentCount"] = None
    output["pulse"]["verifiedCountryCount"] = None
    for axis in output["axes"]:
        if axis.get("observation", {}).get("kind") == "historical_provider_status":
            axis["observation"]["currentStatusVerified"] = False
    return output


def main():
    root = pathlib.Path(__file__).resolve().parents[1]
    state = read_json(root / "data" / "voce-six-axes-state.json")
    print(json.dumps(build(root, state), sort_keys=True))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Six-axis report failed ({type(exc).__name__}).", file=sys.stderr)
        sys.exit(1)
