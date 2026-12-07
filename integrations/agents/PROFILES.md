# Connect to VOCE Intelligence

Any HTTPS client can read the public catalogue and individual role definitions. Start with the [multilingual guide](https://voce.life/connect-agents), [machine discovery](https://voce.life/voce-connect/discovery.json) or [repository mirror](../../voce-connect). No credentials are required to read the profiles. An external service can host an unchanged copy with the accompanying licences and source information.

```sh
curl -fsSL https://voce.life/voce-connect/catalog.json
curl -fsSL https://voce.life/voce-connect/profiles/language-translator.txt
```

Select a catalogue ID and request `profiles/{id}.txt` relative to the catalogue. Each entry identifies the original repository, file, and SHA-256 of the exact bytes. The sources table records the pinned revision and licence. Agency Agents and VoltAgent authored the upstream profiles. VOCE Intelligence publishes this selection and its local runner. The dates, locales and clients in VOCE verification reports indicate test scope; they do not establish endorsements or installations.

## Run a profile locally

From the repository root, use Python 3 and a running OpenAI-compatible chat server on loopback. Supply its model identifier and port. The worker can use CPU or a GPU supported by its inference runtime. For example, with the existing VOCE Ministral CPU worker running:

```sh
echo 'Translate the public notice "Entry is free" into Italian.' | python3 scripts/voce_profile.py language-translator --data-class synthetic --port 8081 --model Ministral-3-8B-Instruct-2512-Q4_K_M
```

The runner verifies the profile digest and sends the role body and brief to the selected model. It grants no tools and does not execute model output. Full mode may need a larger context window. Use `--mode summary` to run only the publisher’s role description. Both modes identify the profile, upstream author, model and mode in the response. Keep public and synthetic tasks within the model’s context window.

## Reproduce verification

Run `python3 tests/voce_world_profiles.py` to check the catalogue, licences and every full profile. The [comparative workflow](../../.github/workflows/voce-world-profiles.yml) exercises the compact role descriptions with Qwen3-8B and Ministral 3 8B on CPU. Both receive the same per-profile synthetic correction brief. Scoring requires an exact approved reference. Artifacts preserve output, time and errors per call. This checks transport and a simple editorial task across profiles. It does not evaluate each profession or the full role text. To reproduce one shard locally, run `bash scripts/voce_cpu_pilot.sh --profiles 0` (shards 0 to 3). The runner downloads the two pinned models and uses local compute.

To connect to VOCE's separate public citation service, use the [MCP guide](https://voce.life/mcp-connect).
