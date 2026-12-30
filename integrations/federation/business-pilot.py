"""Execute bounded, leased business qualification work on a shared CPU runner."""
import argparse
import asyncio
import json
import os
import subprocess
import sys
import uuid
from functools import lru_cache
from importlib.metadata import version
from pathlib import Path

from framework_missions import (
    ROOT, authorize, canonical, digest, load_inputs, mission_batches, plan_for, qualify,
    read_json, snapshot_input, write_bytes, write_json,
)


@lru_cache(maxsize=3)
def discover(query):
    if query not in {"Qwen", "sarvamai", "SmolLM2"}:
        raise ValueError("Unexpected Hub query")
    bridge = ROOT / "integrations/huggingface/hub-bridge.mjs"
    raw = subprocess.check_output(["node", str(bridge), "models", query],
                                  timeout=25, text=True)
    return json.loads(raw)


def qualification_tool(inputs):
    from smolagents import Tool

    class RegionalQualification(Tool):
        name = "regional_provider_qualification"
        description = "Build a sourced regional provider qualification sheet for a registered profile."
        inputs = {"slot": {"type": "string", "description": "Approved regional profile identifier."}}
        output_type = "string"

        def forward(self, slot: str) -> str:
            cohort_id, profile_id = slot.split("--", 1)
            scope = snapshot_input(*inputs, profile_id, cohort_id)
            path = ROOT / "voce-connect/profiles" / (profile_id + ".txt")
            return json.dumps(qualify(scope, discover(scope["candidateQuery"]), path.read_bytes()))

    return RegionalQualification()


async def execute(authorized, inputs, out):
    from agentscope.mcp import MCPClient, StdioMCPConfig

    receipts, results, failures = {}, {}, {}
    framework_versions = {name: version(name) for name in ("smolagents", "agentscope")}

    async def lane(items, attempt):
        lane_id = str(uuid.uuid4())
        client = MCPClient(name="voce-cpu-" + lane_id, is_stateful=True,
                           mcp_config=StdioMCPConfig(command=sys.executable,
                           args=[str(ROOT / "scripts/voce_quantum_mcp.py")]))
        connected = False

        def record_failure(item, exc):
            failures[item["missionId"]] = {**item, "attempt": attempt,
                                            "executorId": lane_id,
                                            "error": type(exc).__name__}

        try:
            await client.connect()
            connected = True
            reference = next(t for t in await client.list_tools()
                             if t.name.endswith("voce_quantum_reference"))
            tool = qualification_tool(inputs)
            for item in items:
                mid = item["missionId"]
                try:
                    outcome = await asyncio.to_thread(tool, slot=item["slotId"])
                    result = json.loads(str(outcome))
                    raw = await asyncio.wait_for(reference(provider="local-cpu", vertices=3,
                                                 edges=[[0, 1], [1, 2], [0, 2]],
                                                 data_class="synthetic"), timeout=30)
                    check = json.loads(next(b.text for b in raw.content if hasattr(b, "text")))
                    optimum = check["reference"]["classical"]["optimum"]
                    if optimum != 2 or check["remoteSubmission"] is not False:
                        raise ValueError("Unexpected CPU reference result")
                    payload = canonical(result)
                    write_bytes(out / "voce-federation-results" / (mid + ".json"), payload)
                    previous_failure = failures.pop(mid, None)
                    receipts[mid] = {
                        **item, **framework_versions, "attempt": attempt, "executorId": lane_id,
                        "priorExecutorId": previous_failure["executorId"] if previous_failure else None,
                        "executionIdentityScope": "logical-slot/shared-github-principal",
                        "status": "tools-executed", "models": result["candidateCount"],
                        "optimum": optimum, "processor": "local-cpu", "remoteSubmission": False,
                        "inferencePerformed": False, "resultDigest": digest(payload),
                    }
                    results[mid] = result
                except Exception as exc:
                    record_failure(item, exc)
        except Exception as exc:
            for item in items:
                if item["missionId"] not in receipts:
                    record_failure(item, exc)
        finally:
            if connected:
                try:
                    await client.close()
                except Exception as exc:
                    print("MCP session cleanup:", type(exc).__name__, file=sys.stderr)

    batches = mission_batches(authorized)
    cursor, window = 0, 1
    while cursor < len(batches):
        # Double admitted batch capacity after a successful wave; actual
        # concurrency remains bounded to four local MCP sessions.
        wave = batches[cursor:cursor + window]
        for batch in wave:
            pending = batch
            for attempt in (1, 2):
                if not pending:
                    break
                lanes = min(4, len(pending))
                await asyncio.gather(*(lane(pending[i::lanes], attempt) for i in range(lanes)))
                pending = [item for item in pending if item["missionId"] not in receipts]
            write_json(out / "voce-federation-receipts.json",
                       [receipts[item["missionId"]] for item in authorized if item["missionId"] in receipts])
            write_json(out / "voce-federation-deliverables.json", results)
            write_json(out / "voce-federation-failures.json", list(failures.values()))
        cursor += len(wave)
        if failures:
            break
        window = min(window * 2, 80)

    # Preserve empty-plan outputs and explicitly identify unexecuted missions.
    write_json(out / "voce-federation-receipts.json",
               [receipts[item["missionId"]] for item in authorized if item["missionId"] in receipts])
    write_json(out / "voce-federation-deliverables.json", results)
    write_json(out / "voce-federation-failures.json", list(failures.values()))
    write_json(out / "voce-federation-deferred.json",
               [item for item in authorized if item["missionId"] not in receipts and item["missionId"] not in failures])
    print(json.dumps({"cpuToolReceipts": len(receipts), "isolatedFailures": len(failures),
                      "inferences": 0, "physicalQpu": 0, "gpuJobs": 0}))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan", action="store_true")
    args = parser.parse_args()
    out = Path(os.environ.get("VOCE_FEDERATION_DIR", "."))
    inputs = load_inputs()
    plan = plan_for(int(os.environ.get("VOCE_STAGE", "10")),
                    int(os.environ.get("VOCE_PREVIOUS_STAGE", "0")), inputs)
    if args.plan:
        write_json(out / "voce-federation-plan.json", plan)
        return
    if plan != read_json(out / "voce-federation-plan.json"):
        raise ValueError("Runtime plan differs from pinned assignment inputs")
    grants = read_json(out / "voce-federation-authorized.json")
    authorized = authorize(plan, grants)
    if len(authorized) > 10:
        raise ValueError("Batch lease limit exceeded")
    asyncio.run(execute(authorized, inputs, out))


if __name__ == "__main__":
    main()
