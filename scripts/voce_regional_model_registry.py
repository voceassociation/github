"""Read-only model registry checks and opt-in local enrichment.
No hosted inference, no credentials, no private data, no model output treated as fact.
"""
import json
import urllib.request
import urllib.parse

MODELS={
 "qwen-embedding":{"repo":"Qwen/Qwen3-Embedding-0.6B","region":"CN","purpose":"multilingual semantic matching","expected_license":"apache-2.0"},
 "jais":{"repo":"inception42/jais-family-590m-chat","region":"AE","purpose":"Arabic-English extraction","expected_license":"apache-2.0"},
 "falcon":{"repo":"tiiuae/Falcon-H1-3B-Base","region":"AE","purpose":"Arabic multilingual benchmark","expected_license":None}
}
def probe():
    out=[]
    for key,m in MODELS.items():
        try:
            req=urllib.request.Request("https://huggingface.co/api/models/"+m["repo"],headers={"User-Agent":"VOCE-model-registry/0.1"})
            with urllib.request.urlopen(req,timeout=20) as f:
                obj=json.loads(f.read(2_000_000))
            license_id=(obj.get("cardData") or {}).get("license")
            out.append({"id":key,**m,"observed_license":license_id,"revision":obj.get("sha"),"status":"metadata_verified" if obj.get("sha") and obj.get("id")==m["repo"] else "metadata_review","license_matches":license_id==m["expected_license"] if m["expected_license"] else None,"inference":"not_tested"})
        except Exception as e:
            out.append({"id":key,**m,"status":"unavailable","error_type":type(e).__name__,"inference":"not_tested"})
    return out
if __name__=="__main__":
    print(json.dumps(probe(),ensure_ascii=False,indent=2))
