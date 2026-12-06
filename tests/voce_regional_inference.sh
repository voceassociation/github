#!/usr/bin/env bash
# An end-to-end CPU integration test using public, checksum-pinned model files.
set -euo pipefail
work=$(mktemp -d)
pids=()
cleanup() {
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  rm -rf "$work"
}
trap cleanup EXIT
download() {
  curl -fsSL --retry 2 --max-time 300 "$1" -o "$work/$2"
  (cd "$work" && echo "$3  $2" | sha256sum --check --status)
}
download https://github.com/ggml-org/llama.cpp/releases/download/b8500/llama-b8500-bin-ubuntu-x64.tar.gz server.tgz f143ec751cc9cb5b2276305dd7264d02d95cb8f825e1b914a18d8cc08f1a0039
tar -xzf "$work/server.tgz" -C "$work"
server=$(find "$work" -type f -name llama-server -print -quit)
export LD_LIBRARY_PATH="$(dirname "$server")${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
download https://huggingface.co/ibm-granite/granite-3.3-2b-instruct-GGUF/resolve/5696108c96089f29893129f14ab5b1c66c32f3e2/granite-3.3-2b-instruct-Q4_K_M.gguf granite.gguf ac71e9e32c0bea919b409c5918f69ca74339854b0319c5065e4e9fb6d95c4852
download https://huggingface.co/SakanaAI/TinySwallow-1.5B-Instruct-GGUF/resolve/38c003aaf8be9d17af11dece1fbabeb873c567fa/tinyswallow-1.5b-instruct-q5_k_m.gguf swallow.gguf 85aab0b1776d358eb04e79f47af7856f21ffc60514dad072c97debb94b7782f2
start() {
  "$server" --host 127.0.0.1 --port "$2" --alias "$1" -m "$work/$1.gguf" -ngl 0 -c 2048 -np 1 --jinja >"$work/$1.log" 2>&1 &
  pids+=("$!")
  for ((i=0;i<90;i++)); do
    if curl -fs "http://127.0.0.1:$2/health" >/dev/null; then return; fi
    if ! kill -0 "${pids[-1]}" 2>/dev/null; then break; fi
    sleep 1
  done
  tail -30 "$work/$1.log" >&2
  return 1
}
start granite 8181
start swallow 8182
export VOCE_WORKERS_FILE="$work/workers.json"
cat > "$VOCE_WORKERS_FILE" <<'JSON'
[
  {"id":"ibm-us","model":"granite","port":8181,"priority":1,"languages":["en"],"kinds":["research"],"backend":"cpu"},
  {"id":"sakana-jp","model":"swallow","port":8182,"priority":1,"languages":["ja"],"kinds":["research"],"backend":"cpu"}
]
JSON
python - "$work" <<'PY'
import json, subprocess, sys
from pathlib import Path
directory = Path(sys.argv[1])
cli = ["node","scripts/voce_network.mjs"]
status = json.loads(subprocess.check_output([*cli,"status"]))
assert len(status)==2 and all(row["model_listed"] for row in status)
for language, expected, prompt in [
    ("en","ibm-us","Source: the exhibition opens on 17 May. Which day of the month is the opening? Reply using only an Arabic numeral."),
    ("ja","sakana-jp","資料：展示会は5月17日に開幕する。開幕日は何日ですか。半角数字だけで答えてください。")
]:
    path = directory / (language + ".json")
    path.write_text(json.dumps(dict(kind="research",dataClass="synthetic",languages=[language],backend="cpu",prompt=prompt)))
    result = json.loads(subprocess.check_output([*cli,"run",str(path)]))
    print(json.dumps(dict(language=language,provider=result.get("provider"),answer=result.get("text"),attempts=result["attempts"]), ensure_ascii=False),flush=True)
    assert result["provider"]==expected and result["status"]=="ok"
    import re
    assert re.findall(r"\d+",result["text"])==["17"]
PY
