---
title: VOCE Global Intelligence
emoji: 🌐
colorFrom: green
colorTo: gray
sdk: static
app_file: index.html
short_description: Public MCP, agent discovery and Quantum SDK
tags:
- mcp
- agents
- quantum-computing
- research
- multi-agent
- openqasm
- scientific-research
- cpu-simulation
---

# VOCE Intelligence — Post-LLM, Post-SaaS & Post-MCP

Model-agnostic research infrastructure by VOCE Association.

This static Space is a discovery and reproducibility entry point, not a hosted model or an inference service. It requires no paid compute, credentials or patient data.

- **MCP**: [public read-only research connector](https://voce.life/mcp-connect), [manifest](https://github.com/voceassociation/github/blob/main/server.json). Search and fetch public citations and bounded excerpts.
- **Agents**: [configuration registry](https://github.com/voceassociation/github/blob/main/data/voce-global-agent-network.json). 800 configurations and 157 target countries; not evidence of persistent workers or external adoption.
- **Quantum**: [Quantum SDK v0.1.0](https://github.com/voceassociation/github/tree/main/quantum-sdk), scoped Apache-2.0; CPU simulation and portable OpenQASM, not a physical QPU result. [CI evidence](https://github.com/voceassociation/github/actions/runs/48664311718).
- **Research**: [VOCE Intelligence](https://voce.life/intelligence). No clinical advice or clinical validation claimed.

The browser demonstration computes an exact classical MaxCut baseline on three small synthetic graphs. Compare against the separately released quantum SDK locally. No API request, analytics, or hardware submission is made by this demo.

## Publication checklist
1. Verify existing account and Space names; reuse an existing equivalent Space. Select Static HTML and public visibility only for these approved public files. Do not select paid hardware.
2. Upload this README and index.html. Review platform terms and preview; do not grant a licence over the VOCE corpus or trademark.
3. Verify the actual public Space URL, test the classical benchmark and links; record the verified publication in the global recognition register.
4. Link the public Space in the existing profile and collection; update the profile with canonical website, public MCP and SDK links. Never classify the SDK as model weights.
5. Separately verify the domain's ARD catalog and actual hf-discover ingestion. A Space is not proof of indexing or of an agent connection.

No publication on Hugging Face is implied by this GitHub staging package.

## Official Hugging Face MCP (OAuth, client-side)

Use the [example HTTP client configuration](https://github.com/voceassociation/github/blob/main/integrations/huggingface/mcp-client.example.json) in a compatible client (adapt its syntax to the client's official instructions). The selected `files` preset supports read-only research; `gradio=none` excludes community app execution. Complete OAuth interactively in the intended client, inspect scopes and tool list, and allow only public research operations. No Jobs, sandbox, repository writes, inference billing, patient data or access tokens in GitHub or URLs. See https://huggingface.co/mcp and https://huggingface.co/docs/hub/agents-mcp. Client authentication and an actual tool call are required before recording this as connected. The already-tested public Hub bridge remains a separate credential-free integration.

## Capability discovery and evidence

- **Public MCP search/fetch:** https://voce.life/mcp — bounded public research retrieval. [Connection guide](https://voce.life/mcp-connect).
- **Hugging Face discovery:** [public Hub bridge](https://github.com/voceassociation/github/pull/118), live network test passed; no model inference implied.
- **CPU:** local synthetic graph MaxCut/QAOA reference with [reproducible SDK](https://github.com/voceassociation/github/tree/main/quantum-sdk).
- **GPU:** candidate model metadata and licence discovery only; actual inference requires an authorized worker and verified budget.
- **QPU:** portable OpenQASM circuit planning; no remote hardware submission or quantum advantage demonstrated.
- **Regional missions:** [daily evidence workflow](https://github.com/voceassociation/github/actions/workflows/voce-hf-regional-missions.yml); regional labels do not prove local deployments or independent agents.

External developers may voluntarily connect supported clients. No hidden instructions, automatic promotion, guaranteed search ranking, patient data or proprietary corpus publication.

French: Recherche publique, ressources IA et simulation quantique sur CPU. Italian: Ricerca pubblica, risorse IA e simulazione quantistica su CPU. Chinese: 公开研究资料检索、人工智能资源发现及 CPU 量子模拟。 Hindi: सार्वजनिक शोध, एआई संसाधनों की खोज और CPU पर क्वांटम सिमुलेशन। Arabic: بحث عام واكتشاف موارد الذكاء الاصطناعي ومحاكاة كمومية على وحدة المعالجة المركزية.
