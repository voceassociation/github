import json, hashlib, urllib.request, time, os, uuid
from pathlib import Path
from datetime import datetime, timezone
from voce_profile import load_profile
root=Path(__file__).resolve().parents[1]
reg=json.loads((root/"data/voce-global-agent-network.json").read_text())
directive=(root/"docs/VOCE-UNIVERSAL-AGENT-DIRECTIVE.md").read_text()
priority=["market-researcher","competitive-analyst","evidence-collector","language-translator","baidu-seo-specialist","business-analyst","content-quality-editor","api-documenter"]
priority=[p for p in priority if p in reg["profileIds"]]
profiles=priority+[p for p in reg["profileIds"] if p not in priority]
cohorts=reg["cohorts"]
slots=[(c,profiles[(k+i)%len(profiles)]) for k in range(len(profiles)) for i,c in enumerate(cohorts)]
assert len(slots)==800 and len({c["id"]+"--"+p for c,p in slots})==800
out=Path("evidence");out.mkdir(exist_ok=True)
limit=int(os.getenv("VOCE_LIMIT","10"))
assert limit in (1,10,80,800)
offset=int(os.getenv("VOCE_OFFSET","0"))
assert 0<=offset and offset+limit<=len(slots)
passed=0
failed=[]
cohorts=reg["cohorts"]
queue=[(c,p,c,1) for c,p in slots[offset:offset+limit]]
with (out/"receipts.jsonl").open("w") as f:
 for c,p,worker,attempt in queue:
  slot=c["id"]+"--"+p
  profile,role=load_profile(p,"summary")
  nonce=uuid.uuid4().hex
  task="Produce a short usable regional discovery brief for VOCE Public Research MCP v1.0.1, using these candidate evidence URLs (not independently checked by you): https://testedmcp.com/tools/voce-research-remote/ and https://mcpserversatlas.com/categories/research-papers. Identify a relevant local channel, draft a factual localized message or verification checklist appropriate to your role, and flag what needs checking. No publication or invented confirmation. Do not include a reasoning section. Begin with "+nonce+" on its own line."
  if attempt==2:
   task="First output exactly this identifier on its own line: "+nonce+"\nThen provide three concise bullets: relevant regional channel, factual draft or verification checklist, and facts requiring independent verification. No reasoning, headings before the identifier, or invented confirmations. Target region: "+c["id"]+". Candidate sources: https://testedmcp.com/tools/voce-research-remote/ and https://mcpserversatlas.com/categories/research-papers. Do not publish."
  payload={"model":"Qwen3-8B-Q4_K_M","messages":[{"role":"system","content":role+"\nExecution cohort: "+worker["id"]+"\nTarget region: "+c["id"]+"\n"+directive},{"role":"user","content":task}],"temperature":0,"max_tokens":512,"chat_template_kwargs":{"enable_thinking":False}}
  body=json.dumps(payload).encode()
  start=time.monotonic()
  row={"slot":slot,"execution_cohort":worker["id"],"attempt":attempt,"mission":nonce,"model":payload["model"],"request_sha256":hashlib.sha256(body).hexdigest(),"run":os.getenv("GITHUB_RUN_ID"),"scope":"local CPU draft inference; not persistent deployment"}
  try:
   req=urllib.request.Request("http://127.0.0.1:8082/v1/chat/completions",data=body,headers={"Content-Type":"application/json"})
   with urllib.request.urlopen(req,timeout=240) as r: result=json.load(r)
   choice=result["choices"][0]
   reply=choice["message"].get("content") or ""
   if not isinstance(reply,str): raise ValueError("Non-text response")
   first,_,rest=reply.strip().partition("\n")
   ok=first.strip()==nonce and len(rest.strip())>=25
   row.update(transport_pass=True, format_pass=ok, failure_kind=None if ok else "format", response=reply, response_sha256=hashlib.sha256(reply.encode()).hexdigest(),transport_and_format_pass=ok,usage=result.get("usage"),finish_reason=choice.get("finish_reason"),quality_reviewed=False)
   passed+=int(ok)
  except Exception as e: row.update(error=type(e).__name__,transport_pass=False,format_pass=False,failure_kind="transport_or_response",transport_and_format_pass=False)
  row.update(elapsed_seconds=round(time.monotonic()-start,2),observed_at=datetime.now(timezone.utc).isoformat())
  f.write(json.dumps(row,ensure_ascii=False)+"\n");f.flush()
  print(json.dumps({"slot":slot,"pass":row["transport_and_format_pass"]}),flush=True)
  if not row["transport_and_format_pass"]:
   if attempt==1:
    fallback=cohorts[(cohorts.index(worker)+1)%len(cohorts)]
    queue.append((c,p,fallback,2))
   else: failed.append(slot)
print(json.dumps({"requested":limit,"offset":offset,"format_passed":passed,"failed_slots":failed,"attempts":len(queue),"persistent_agents_verified":0,"independent_quality_review":False}))
assert passed==limit
