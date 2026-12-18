#!/usr/bin/env bash
set -euo pipefail
if [[ ${1:-} == --zai-review ]]; then
  echo 'Use --qwen-draft, then run the separate --review step.' >&2
  exit 2
fi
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
if [[ ${1:-} != --qwen-draft ]]; then
  fetch_verified "https://huggingface.co/unsloth/Ministral-3-8B-Instruct-2512-GGUF/resolve/b124e4cf94e9c6283d27610671cb1d61da756696/$m.gguf" "$m.gguf" 35a2631dda44a5715a5d47e6acc3c683ea9e81b6cbe3e4203d44a13cd131ccd0
  start_server "$m" 8081
fi
if [[ ${1:-} == --check-copy ]]; then
  python scripts/voce_copy_benchmark.py
  exit
fi
fetch_verified "https://huggingface.co/Qwen/Qwen3-8B-GGUF/resolve/7c41481f57cb95916b40956ab2f0b139b296d974/$q.gguf" "$q.gguf" d98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785
start_server "$q" 8082
if [[ ${1:-} == --qwen-draft ]]; then
  node scripts/voce_qwen_zai_review.mjs --draft
  exit
fi
if [[ ${1:-} == --profiles ]]; then
  python3 tests/voce_world_profiles.py --shard "$2"
  exit
fi
node scripts/voce_bilingual_pilot.mjs "${1:-pilot-evidence}"
