#!/usr/bin/env bash
set -euo pipefail
work=$(mktemp -d)
pids=()
cleanup() {
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  rm -rf "$work"
}
trap cleanup EXIT
fetch_verified() {
  curl --fail --silent --show-error --location --retry 2 --max-time 600 -o "$work/$2" "$1"
  (cd "$work" && echo "$3  $2" | sha256sum --check --status)
}
fetch_verified https://github.com/ggml-org/llama.cpp/releases/download/b8500/llama-b8500-bin-ubuntu-x64.tar.gz server.tgz f143ec751cc9cb5b2276305dd7264d02d95cb8f825e1b914a18d8cc08f1a0039
tar -xzf "$work/server.tgz" -C "$work"
server=$(find "$work" -type f -name llama-server -print -quit)
export LD_LIBRARY_PATH="$(dirname "$server")${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
m=Ministral-3-8B-Instruct-2512-Q4_K_M
q=Qwen3-8B-Q4_K_M
start_server() {
  "$server" --host 127.0.0.1 --port "$2" -m "$work/$1.gguf" --alias "$1" -ngl 0 -c 2048 -np 1 -t "$(nproc)" --jinja --reasoning off --no-warmup >"$work/server-$2.log" 2>&1 &
  pids+=("$!")
  for ((attempt=0;attempt<120;attempt++)); do
    if curl -fs "http://127.0.0.1:$2/health" >/dev/null; then return; fi
    if ! kill -0 "${pids[-1]}" 2>/dev/null; then break; fi
    sleep 1
  done
  tail -30 "$work/server-$2.log" >&2
  return 1
}
case "${1:-}" in
  ministral) model="$m"; fetch_verified "https://huggingface.co/unsloth/Ministral-3-8B-Instruct-2512-GGUF/resolve/b124e4cf94e9c6283d27610671cb1d61da756696/$m.gguf" "$m.gguf" 35a2631dda44a5715a5d47e6acc3c683ea9e81b6cbe3e4203d44a13cd131ccd0 ;;
  qwen) model="$q"; fetch_verified "https://huggingface.co/Qwen/Qwen3-8B-GGUF/resolve/7c41481f57cb95916b40956ab2f0b139b296d974/$q.gguf" "$q.gguf" d98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785 ;;
  *) exit 2 ;;
esac
start_server "$model" 8081
python3 - "$model" <<'PY'
import json, subprocess, sys, tempfile, time, platform
from pathlib import Path
model=sys.argv[1]
plan=json.loads(subprocess.check_output(["node","scripts/voce_global_slots.mjs","plan"],text=True))
slots=plan["slots"]
regions=sorted({s["region"] for s in slots})
assert len(regions)==10 and len(slots)==800
# One real inference per cohort; shared reference extraction, not a test of local language competence.
results=[]
out=Path("global-cpu-evidence.json")
for i,region in enumerate(regions):
    slot=next(s for s in slots if s["region"]==region and s["profile"]=="brand-guardian")
    code=f"VOCE-REGION-{i+1:02d}"
    language=slot["languages"][0]
    with tempfile.TemporaryDirectory() as d:
        brief=Path(d)/"brief.txt"
        brief.write_text(f"Synthetic transport test. Approved reference: {code}. Return the exact approved reference as plain text only. Do not use Markdown, bold, asterisks, quotes, code fences, labels or explanations. Preserve the reference exactly regardless of language.",encoding="utf-8")
        start=time.monotonic()
        record={"slot":slot["id"],"region":region,"requestedLanguage":language,"model":model,"backend":"cpu","expected":code}
        try:
            proc=subprocess.run(["node","scripts/voce_global_slots.mjs","run",slot["id"],language,"8081",model,str(brief),"synthetic"],capture_output=True,text=True,timeout=200)
            record["exitCode"]=proc.returncode
            if proc.returncode==0:
                result=json.loads(proc.stdout)
                record["response"]=result["result"]["text"]
                record["referencePassed"]=record["response"].strip()==code
                record["inferenceCompleted"]=True
            else:
                record["inferenceCompleted"]=False
                record["referencePassed"]=False
        except (subprocess.TimeoutExpired, ValueError, KeyError) as e:
            record.update(inferenceCompleted=False,referencePassed=False,error=type(e).__name__)
        record["elapsedSeconds"]=round(time.monotonic()-start,3)
        results.append(record)
        out.write_text(json.dumps({"model":model,"backend":"cpu","hardware":platform.machine(),"scope":"temporary CPU inference; one profile per cohort; exact reference only; no deployment or external actions","results":results},ensure_ascii=False,indent=2),encoding="utf-8")
        print(json.dumps(record,ensure_ascii=False),flush=True)
print("Completed:",sum(r["inferenceCompleted"] for r in results),"Reference passed:",sum(r["referencePassed"] for r in results))
if not all(r["inferenceCompleted"] and r["referencePassed"] for r in results):sys.exit(1)
PY
