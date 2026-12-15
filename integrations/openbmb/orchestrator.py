import json
from pathlib import Path

ROOT=Path(__file__).resolve().parent
STAGES=[
 ("foundation",["OpenViking","FlagEmbedding"]),
 ("knowledge",["MinerU","WeKnora","UltraRAG"]),
 ("inference",["LMDeploy","MiniCPM","VoxCPM","DeepEP"]),
 ("agents",["AgentCPM","AgentCPM-GUI"]),
 ("evaluation",["OpenCompass"])
]
def plan(registry):
    items={t["name"]:t for t in registry["technologies"]}
    assert len(items)==12
    assert {n for _,names in STAGES for n in names}==set(items)
    result=[]
    for stage,names in STAGES:
        for name in names:
            t=items[name]
            if t.get("license")=="NOASSERTION": action="review_license"
            elif t["qualification"]=="agpl_compliance_review": action="review_agpl"
            elif t["qualification"]=="dependency_conflict": action="resolve_dependencies"
            elif t["qualification"]=="gpu_runtime_and_storage_preflight": action="verify_gpu_and_storage"
            else: action="qualify_runtime"
            result.append(dict(stage=stage,name=name,revision=t["revision"],action=action,production=False,paid_fallback=False,execution_authorized=False,required_evidence=["license_clearance","runtime_receipt","cost_verification","ARGOS_review"]))
    return result

if __name__=="__main__":
    registry=json.loads((ROOT/"technology-registry.json").read_text())
    tasks=plan(registry)
    assert len(tasks)==12 and not any(t["production"] or t["paid_fallback"] or t["execution_authorized"] for t in tasks)
    print(json.dumps({"scope":"qualification only","base_review":"scripts/voce_qwen_zai_review.mjs","slot_supervision":"integrations/openbmb/supervision.mjs","tasks":tasks},indent=2))
