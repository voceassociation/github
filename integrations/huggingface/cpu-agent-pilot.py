"""Run a real, bounded Hugging Face CPU model on the broker's three role-specific public missions.
No remote inference, arbitrary tool execution, private records, or automatic publication."""
import hashlib, json, pathlib, time
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM

MODEL = "HuggingFaceTB/SmolLM2-135M-Instruct"
REVISION = "8065371cb317383b7a3ea72b72ab5affe24bd30f"
torch.set_num_threads(2)
source = json.loads(pathlib.Path("voce-hf-agent-bindings.json").read_text())
assert source["configured"] == 800
tokenizer = AutoTokenizer.from_pretrained(MODEL, revision=REVISION, trust_remote_code=False)
model = AutoModelForCausalLM.from_pretrained(MODEL, revision=REVISION, trust_remote_code=False, use_safetensors=True).to("cpu").eval()
drafts = []
for mission in source["missions"]:
    if mission["status"] != "tools-executed":
        continue
    fact = mission["factSheet"]
    prompt = ("Draft one short English sentence for a public technical note from VOCE Association. "
              "Use only the facts below. Do not claim external endorsement, active agents, GPU/QPU execution or clinical validation. "
              "This is a draft for human review, not an outreach message. Role: " + mission["duty"] + ". Facts: " + fact)
    ids = tokenizer.apply_chat_template([{"role":"user","content":prompt}], tokenize=True, add_generation_prompt=True, return_tensors="pt")
    started = time.monotonic()
    with torch.inference_mode():
        out = model.generate(ids, attention_mask=torch.ones_like(ids), max_new_tokens=64, do_sample=False, pad_token_id=tokenizer.eos_token_id)
    new = out[0, ids.shape[-1]:]
    text = tokenizer.decode(new, skip_special_tokens=True).strip()
    # A model response is evidence of inference, never of factual or editorial quality.
    drafts.append({"slotId":mission["slotId"],"status":"inference-returned" if text else "empty-response","device":str(next(model.parameters()).device),"model":MODEL,"revision":REVISION,"generatedTokens":int(new.numel()),"seconds":round(time.monotonic()-started,3),"draft":text,"responseSha256":hashlib.sha256(text.encode()).hexdigest(),"qualityVerified":False,"publicationAuthorized":False})
report = {"schema":"voce.hf.cpu.agent-pilot.v1","model":MODEL,"revision":REVISION,"modelLicense":"Apache-2.0","drafts":drafts,"externalAgentsVerified":0,"gpuExecutions":0,"qpuSubmissions":0}
pathlib.Path("voce-hf-cpu-agent-report.json").write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps({"cpuModel":MODEL,"device":str(next(model.parameters()).device),"roleResponses":sum(d["status"]=="inference-returned" for d in drafts),"draftQualityVerified":False,"externalAgentsVerified":0}))
assert len(drafts)==3 and all(d["status"]=="inference-returned" for d in drafts)
