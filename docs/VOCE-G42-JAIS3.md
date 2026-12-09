# G42 / Jais 3 — VOCE GCC trial

Jais 3 is published by Inception42 (G42 UAE) and the Institute of Foundation Models. The open-weight `inception42/Jais-3-0.9B` model is Apache-2.0. VOCE uses the existing `gcc-mena--language-translator` profile with this model for operator-triggered Arabic drafts. No partnership, hosted G42 account, continuously running agent, country approval or model-quality result is implied.

## Run on an authorised local worker

1. Review the [publisher model card](https://huggingface.co/inception42/Jais-3-0.9B), licence, code and model files before any download or execution. The card's example uses `trust_remote_code=True`; do not bypass code review to make it work.
2. Provide your own loopback OpenAI-compatible model server. The publisher documents vLLM/SGLang and `vllm serve "inception42/Jais-3-0.9B"`; keep the server bound to `127.0.0.1`, choose its port, and confirm its advertised model ID matches the preset. No server startup or network download is performed by VOCE's preset.
3. Put a public or synthetic Arabic task in a local text file. Run:

```sh
node scripts/voce_jais3_gcc.mjs self-test
node scripts/voce_jais3_gcc.mjs run 8000 /path/to/synthetic-arabic-task.txt synthetic
```

The preset pins the model and routes through `scripts/voce_global_slots.mjs` and `scripts/voce_profile.py`. That runner sends one text-only request to `127.0.0.1:PORT/v1/chat/completions` and returns a draft. It has no tool, publication, clinical or external-action permission. To test the request path without running Jais, execute `python3 tests/test_voce_jais3_mock.py`.

## Evidence and next gate

As of 9 December 2026, syntax, argument rejection and one synthetic loopback HTTP mock passed. These checks validate the local request path, **not** Jais model inference, Arabic quality, runtime deployment or G42 service access. Before enabling use beyond an operator trial, record a real model run with model revision, hardware, duration, compute cost, Arabic benchmark cases, expected answers and independent review. Compare against the existing baseline and leave the slot `configured-not-running` until that evidence exists.

Publisher: https://inception42.ai/news/Jais3-Launch · Model and licence: https://huggingface.co/inception42/Jais-3-0.9B
