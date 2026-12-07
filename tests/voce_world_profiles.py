"""Verify the public profiles and optionally compare local models on synthetic copy."""
import argparse
import json
import sys
import time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from voce_profile import ROOT, execute, load_profile

catalog = json.loads((ROOT / "catalog.json").read_text())
profiles = catalog["profiles"]
assert len({p["id"] for p in profiles}) == len({p["sha256"] for p in profiles}) == len(profiles) >= 80
assert {p["source"] for p in profiles} == {s["repository"] for s in catalog["sources"]}
for source in catalog["sources"]:
    assert "MIT License" in (ROOT / source["notice"]).read_text()
for profile in profiles:
    _, body = load_profile(profile["id"], "full")
    assert len(body) > 200 and len(load_profile(profile["id"], "summary")[1]) > 15
try:
    load_profile("../catalog", "full")
except ValueError:
    pass
else:
    raise AssertionError("Unknown profile accepted")
print(f"Validated {len(profiles)} distinct profiles and their source digests.", flush=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--shard", type=int, choices=range(4))
    args = parser.parse_args()
    if args.shard is not None:
        # Roles receive the same correction task with a distinct synthetic reference each.
        output = []
        for i in range(args.shard, len(profiles), 4):
            agent = profiles[i]["id"]
            expected = f"V{300+i}"
            brief = (f"The previous public catalogue reference was V{100+i}. "
                     f"The editor approved {expected} as its replacement. "
                     "Return only the approved reference, without punctuation.")
            for model,port in [("Ministral-3-8B-Instruct-2512-Q4_K_M",8081),("Qwen3-8B-Q4_K_M",8082)]:
                start = time.monotonic()
                record = dict(profile=agent, model=model, expected=expected, mode="summary")
                try:
                    answer = execute(agent, brief, "summary", port, model, 32)["text"].strip()
                    record.update(answer=answer, exact=answer == expected)
                except (ValueError,OSError,KeyError,IndexError) as e:
                    record.update(error=str(e),exact=False)
                record["seconds"] = round(time.monotonic()-start, 2)
                output.append(record)
                print(json.dumps(record),flush=True)
        dest = Path(f"profile-benchmark-{args.shard}.json")
        dest.write_text(json.dumps(output,indent=2)+"\n")
        if any("error" in row for row in output):
            sys.exit("One or more inference calls failed")
