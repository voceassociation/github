# VOCE multimodal pilot

The text pilot runs four paired synthetic dossiers through Ministral 3 8B Instruct, Qwen3 8B and the VOCE router. Each receives the same input, one attempt and a ceiling of 512 output tokens. The router selects Ministral for French source material and Qwen for English. This deliberately simple rule is fixed before evaluation. Each source pack contains a correction or a limit on what can be reported. The numeric values, document identifiers, source order and arm order are sampled anew. Each run preserves the source pack, answer key and prompt hashes to support inspection.

A public standard Linux runner runs two pinned Q4_K_M CPU models with llama.cpp b8500. The script verifies the runtime and weight hashes. Each case is tested once per system. Run `bash scripts/voce_cpu_pilot.sh` on Ubuntu x86-64 with sufficient RAM for both weights, about 11 GB of free disk for the downloads, Node 22+, curl, tar and sha256sum. Existing compatible servers can be evaluated with `node scripts/voce_bilingual_pilot.mjs NEW_DIRECTORY`. Ports default to 8081 and 8082. The required served aliases are in the script.

Mechanical success checks the final figure and expected source marker in both output fields, and rejects the superseded figure. The reviewer should use review-blind.json and rubric.json without the run key. Check each language for semantic support, uncertainty, faithful units, omissions and invented claims before consulting run-key.json. Public templates, four cases, warm caches and one trial per arm limit conclusions. Unknown total costs are unmeasured. CI artifacts expire after seven days.

## Video on a GPU

The executable catalogue lives in data/voce_multimodal_registry.json. Existing vendor references for the public site remain in data/applied-solutions.json. List the local and research entries with `python scripts/voce_video.py list`. Each exact model has its own source and status. Regional adoption has not been measured. Entries marked candidate have no runtime adapter. The Seedance hosted endpoint is metered and excluded from execution.

Use an existing CUDA machine with a confirmed free allocation and Python, CUDA-compatible PyTorch, diffusers, transformers, accelerate, sentencepiece, protobuf, huggingface_hub, Pillow, imageio and imageio-ffmpeg. Preparing public weights needs internet and disk. Rendering reads only the pinned local snapshot. GPU rental, electricity and storage are separate from API fees.

    python scripts/voce_video.py prepare wan-t2v
    python scripts/voce_video.py render wan-t2v --revision FULL_SHA_FROM_PREPARE --prompt "A blue ceramic sphere rolls across a pale wooden table in one continuous shot." --output sphere.mp4

For CogVideoX use cogvideox-2b. For a reference-conditioned clip use wan-vace and supply --reference with a local image. The renderer reports the hardware, revision, frame count, time, peak allocated CUDA memory and MP4 SHA-256. The adapter uses CUDA with CPU offload. Video quality needs a rendered clip and review for temporal consistency and prompt adherence. CPU text tests and catalogue checks do not evaluate video quality.

## Coverage

The first selection spans video generation, guided editing, restoration, frame interpolation, speech recognition, multilingual retrieval, OCR, edge inference, video understanding and evaluation. Reviewed upstreams include Wan, Z.ai, ByteDance Seed, Skywork, Tencent, OpenGVLab, HPC-AI Tech, Vchitect, FunAudioLLM, PaddlePaddle and BAAI. Assess the exact checkpoint, licence, task and hardware before promoting any further candidate.

## Run a new bilingual dossier

Start the two loopback model servers under the aliases above, then run `node scripts/voce_synthesise.mjs dossier.json`. Provide a JSON object with dataClass (public or synthetic), questions (array of strings) and documents (array of objects with id and text). Split compound questions into individual points. The runner requires one bilingual response and one exact source quotation per question. It tries Ministral first, then Qwen if the first attempt fails, and returns needs_review when both attempts fail. A matching quotation establishes provenance. Whether it answers the question still requires semantic review. This policy postdates the four-case pilot and has no comparative score yet.

## Place text models on separate local accelerators

With an existing CUDA, ROCm or Metal build of llama.cpp and compatible GGUF weights, list the actual device IDs on the host:

    python scripts/voce_local_gpu.py list

Start one loopback-only server per model. For example, on a host listing CUDA0 and CUDA1, run these in separate terminals:

    python scripts/voce_local_gpu.py serve --device CUDA0 --port 8081 --alias Ministral-3-8B-Instruct-2512-Q4_K_M --model /models/ministral.gguf
    python scripts/voce_local_gpu.py serve --device CUDA1 --port 8082 --alias Qwen3-8B-Q4_K_M --model /models/qwen.gguf

Use IDs printed by each installation. Each process selects one card. Other backends require compatible hardware, drivers and a matching build. The launcher requests layer offload; check the model load logs for the actual layers placed on the GPU. It neither provisions hardware nor downloads weights. The video worker retains its CUDA path. The following catalogue entries are evaluation candidates: Qwen3-VL-8B-Instruct for temporal video references, GLM-OCR for document tables and DeepSeek-R1-0528-Qwen3-8B for challenging interpretations of supplied evidence.

## International worker network

Set VOCE_WORKERS_FILE to a local JSON file containing the worker inventory. An example for a model already served on port 8082:

    [{"id":"qwen-local","model":"Qwen3-8B-Q4_K_M","port":8082,"priority":1,"kinds":["general","research"],"languages":["en","fr","zh"],"backend":"cpu"}]

Each worker declares its model alias, loopback port, priority, task kinds, supported languages and backend (cpu, cuda, rocm or metal). Use the alias advertised by the server. Record only hardware and languages you have verified on that installation. No account, weight download or paid API is activated by editing the inventory.

Run `node scripts/voce_network.mjs status` to check which configured servers currently list the expected alias. Run `node scripts/voce_network.mjs run task.json` with a task such as:

    {"kind":"research","dataClass":"synthetic","languages":["en"],"backend":"cpu","prompt":"Summarise: the exhibition opens on Friday."}

The language and backend filters are optional, match exactly and refer to operator-declared capabilities. Lower numeric priority runs first. The next eligible worker can handle an outage within the original two-attempt limit. The bilingual source-checking command reads the same inventory and requires both fr and en. Without an inventory the original two-server defaults remain available.

For CPU preprocessing, install `scripts/voce-segmentation-requirements.txt` and run `python scripts/voce_segment.py document.json`. Input is an object with dataClass (public or synthetic), language (zh, yue, ja, hi or en) and text. Offsets are Unicode code points in the original source. Tokenisation is distinct from translation, OCR, verification and inference. The regional model catalogue lists additional candidates and their official model cards.

The unified CLI also accepts `node scripts/voce_network.mjs segment document.json` (Python 3 with the segmentation requirements installed). For extraction across documents this preserves offsets within each original language.

To include a server on another authorised machine, forward a local port to that host's loopback inference port using its existing SSH configuration. For example, if your approved SSH alias is voce-worker and the remote model listens on port 8080:

    ssh -NT -o BatchMode=yes -o StrictHostKeyChecking=yes -o ExitOnForwardFailure=yes -L 127.0.0.1:8083:127.0.0.1:8080 voce-worker

Register port 8083 and the model's exact alias in the inventory, then use the status command. Keep the tunnel running for the duration of the session. This example requires an already trusted host, an authorised identity and working SSH access. For Kaggle use the existing private batch notebook workflow. The integration tests use temporary local servers and do not provision persistent remote nodes.

For a real regional routing check on Ubuntu x86-64, run `bash tests/voce_regional_inference.sh`. It verifies the published model hashes, starts the US IBM Granite and Japanese Sakana TinySwallow CPU servers and sends each its language-specific question through the same network CLI.
