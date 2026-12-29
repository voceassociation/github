"""Regional qualification assignments and content-addressed evidence for the pilot."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SERIES = "regional-provider-qualification-v1"
STAGES = {10: 0, 20: 10, 40: 20, 80: 40, 160: 80, 320: 160, 640: 320, 800: 640}
BATCH_LIMIT = 10
CAPACITY_LIMIT = 800


def mission_batches(plan):
    """Partition an admitted plan without changing mission identities."""
    if len(plan) > CAPACITY_LIMIT:
        raise ValueError("Capacity exceeded")
    if len({a['slotId'] for a in plan}) != len(plan) or len({a['missionId'] for a in plan}) != len(plan):
        raise ValueError("Duplicate mission or slot")
    return [plan[i:i + BATCH_LIMIT] for i in range(0, len(plan), BATCH_LIMIT)]

QUERIES = {
    "africa-north-west": "SmolLM2", "africa-east-south": "SmolLM2",
    "gcc-mena": "Qwen", "latin-america-caribbean": "SmolLM2",
    "europe-balkans": "SmolLM2", "north-america": "SmolLM2",
    "china": "Qwen", "south-asia": "sarvamai",
    "east-asia": "Qwen", "southeast-asia-oceania": "Qwen",
}


def canonical(item):
    return json.dumps(item, ensure_ascii=True, sort_keys=True,
                      separators=(",", ":"), allow_nan=False).encode("ascii")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_bytes(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_bytes(data)
    temporary.replace(path)


def write_json(path, data):
    write_bytes(path, canonical(data))


def load_inputs():
    registry = read_json(ROOT / "data/voce-global-agent-network.json")
    catalog = read_json(ROOT / "voce-connect/catalog.json")
    profiles = {p["id"]: p for p in catalog["profiles"]}
    cohorts = {c["id"]: c for c in registry["cohorts"]}
    if len(profiles) != 80 or set(profiles) != set(registry["profileIds"]):
        raise ValueError("Profile catalog and federation registry disagree")
    if len(cohorts) != 10 or set(cohorts) != set(QUERIES):
        raise ValueError("Unrecognized regional assignment scope")
    return profiles, cohorts, {s["repository"]: s for s in catalog["sources"]}


def snapshot_input(profiles, cohorts, sources, profile_id, cohort_id):
    p, c = profiles[profile_id], cohorts[cohort_id]
    return {"series": SERIES, "profile": p, "cohort": c["id"],
            "requiredLanguages": c["languages"], "source": sources[p["source"]],
            "candidateQuery": QUERIES[cohort_id]}


def plan_for(stage, previous, inputs):
    if STAGES.get(stage) != previous:
        raise ValueError("Invalid stage or predecessor")
    profiles, cohorts, sources = inputs
    head = [("china", "evidence-collector"), ("south-asia", "documentation-engineer"),
            ("north-america", "content-quality-editor")]
    cohort_order = [c for c, _ in head] + [c for c in cohorts if c not in dict(head)]
    first_profiles = [p for _, p in head]
    profile_order = first_profiles + [p for p in profiles if p not in first_profiles]
    # Every group of 80 consists of unique base profiles and covers ten cohorts.
    pairs = [(cohort_order[(i + rotation) % 10], p)
             for rotation in range(10) for i, p in enumerate(profile_order)]
    assignments = []
    for c, p in pairs[previous:stage]:
        scope = snapshot_input(profiles, cohorts, sources, p, c)
        assignments.append({"slotId": f"{c}--{p}", "missionId": digest(canonical(scope)),
                            "mission": f"Qualify {profiles[p]['name']} for provider evaluation in {c}"})
    return assignments


def authorize(plan, grants):
    by_slot = {a["slotId"]: a for a in plan}
    seen = set()
    selected = []
    if not isinstance(grants, list):
        raise ValueError("Expected an array of lease grants")
    for g in grants:
        assignment = by_slot.get(g["slotId"])
        if (not assignment or assignment["missionId"] != g["missionId"]
                or g["slotId"] in seen or type(g["epoch"]) is not int or g["epoch"] < 1):
            raise ValueError("Invalid or duplicate lease authorization")
        seen.add(g["slotId"])
        selected.append({**assignment, "epoch": g["epoch"]})
    return selected


def qualify(scope, models, profile_bytes):
    p, source = scope["profile"], scope["source"]
    if digest(profile_bytes) != p["sha256"]:
        raise ValueError("Pinned profile content failed integrity verification")
    if not models:
        raise ValueError("No public candidate records")
    lines = profile_bytes.decode("utf-8").splitlines()
    requirements = [line.strip()[2:][:260] for line in lines
                    if line.lstrip().startswith("- ") and len(line.strip()) > 25][:3]
    if not requirements:
        requirements = [p["summary"]]
    candidates = []
    for model in sorted(models, key=lambda row: row["id"]):
        if not re.fullmatch(r"[\w.\-]+/[\w.\-]+", model["id"], flags=re.ASCII):
            raise ValueError("Invalid model identifier")
        gaps = []
        if not model["license"]:
            gaps.append("license-undeclared")
        if model["gated"] is not False:
            gaps.append("access-conditions-review")
        if not model["pipelineTag"]:
            gaps.append("pipeline-undeclared")
        candidates.append({"id": model["id"], "evidence": model["url"],
                           "licenseTag": model["license"], "pipeline": model["pipelineTag"],
                           "gated": model["gated"], "metadataGaps": gaps})
    return {
        "product": "Regional provider qualification brief", "profile": p["id"],
        "businessCategory": "provider-qualification", "evidenceScope": "public-catalog-metadata",
        "cohort": scope["cohort"], "profileBrief": p["summary"],
        "profileSource": f"https://github.com/{p['source']}/blob/{source['revision']}/{p['path']}",
        "profileSha256": p["sha256"], "catalogLicense": source["license"],
        "roleAcceptanceInputs": requirements,
        "languageTrialsRequired": scope["requiredLanguages"],
        "languageTrialsPerformed": 0, "candidateQuery": scope["candidateQuery"],
        "candidates": candidates, "candidateCount": len(candidates),
        "metadataReviewCount": sum(bool(c["metadataGaps"]) for c in candidates),
        "nextDecision": "Review candidate metadata gaps and test the listed role requirements in each required language before procurement.",
    }
