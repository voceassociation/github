#!/usr/bin/env bash
set -euo pipefail
dir=$(mktemp -d)
pid=
trap 'if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; fi; rm -rf "$dir"' EXIT
base=https://github.com/ggml-org/llama.cpp/releases/download/b8500
curl -fsSL --retry 2 "$base/llama-b8500-bin-ubuntu-x64.tar.gz" -o "$dir/bin.tgz"
(cd "$dir" && echo 'f143ec751cc9cb5b2276305dd7264d02d95cb8f825e1b914a18d8cc08f1a0039  bin.tgz' | sha256sum -c)
tar xf "$dir/bin.tgz" -C "$dir"
server=$(find "$dir" -name llama-server -type f -print -quit)
export LD_LIBRARY_PATH="$(dirname "$server")"
if [[ $VOCE_OCR_MODEL == olmocr ]]; then
  base=https://huggingface.co/lmstudio-community/olmOCR-2-7B-1025-GGUF/resolve/9191740ee2b180bd47741c588d71fcacb40cf200
  model=olmOCR-2-7B-1025-Q4_K_M.gguf
  proj=mmproj-olmOCR-2-7B-1025-F16.gguf
else
  base=https://huggingface.co/unsloth/Ministral-3-8B-Instruct-2512-GGUF/resolve/3731507ec3e867db16d620f73e14d689125758f4
  model=Ministral-3-8B-Instruct-2512-Q4_K_M.gguf
  proj=mmproj-F16.gguf
fi
for name in "$model" "$proj"; do curl -fsSL --retry 2 --max-time 600 "$base/$name" -o "$dir/$name"; done
"$server" --host 127.0.0.1 --port 8183 --alias "$VOCE_OCR_MODEL" -m "$dir/$model" --mmproj "$dir/$proj" -ngl 0 -c 4096 -np 1 -t "$(nproc)" --no-warmup >"$dir/server.log" 2>&1 &
pid=$!
for ((i=0; i<150; i++)); do
  if curl -fs http://127.0.0.1:8183/health >/dev/null; then break; fi
  if ! kill -0 "$pid" 2>/dev/null; then tail -35 "$dir/server.log"; exit 1; fi
  sleep 1
done
python tests/voce_media_pilot.py page
if [[ $VOCE_OCR_MODEL == ministral ]]; then python tests/voce_media_pilot.py names; fi
