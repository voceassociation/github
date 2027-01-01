# Use VOCE Intelligence from an agent

VOCE Association makes two local tools available over MCP stdio. A host configured by its operator can retrieve upstream attribution and use the same CPU publication check as the VOCE command line. No hosted inference account is required for either tool.

| Tool | Agent use |
| --- | --- |
| `voce_capabilities` | Retrieve the tested workflows, upstream projects, limitations, execution interfaces and GitHub Actions evidence. |
| `voce_check_copy` | Check approved and superseded wording in public or synthetic text. Returns exact source positions in Unicode code points and an editorial review decision. |

The [evidence catalogue](evidence.json) distinguishes locally callable MCP tools from CLI workflows requiring models or media. For public research citations, use the separate [remote search and fetch gateway](https://voce.life/mcp-connect). Client configuration and tool use are distinct from publisher endorsement or listing in a marketplace.

## VOCE Intelligence: CPU, GPU, QCPU and Post-SaaS

| Area | What an agent operator can do |
| --- | --- |
| VOCE agents | [Discover the regional profiles and their verification status](../../docs/VOCE-GLOBAL-AGENT-REGISTRY.md), then connect a compatible client using the instructions below. |
| CPU | Run the local publication check on approved text with `voce_check_copy`. See [tested inputs and results](evidence.json). |
| GPU | Inspect the [Kaggle GPU access workflow](../../.github/workflows/voce-kaggle.yml). Verify accelerator allocation in the individual run before reporting GPU execution. |
| QCPU | Inspect the [Quafu hardware result](https://github.com/voceassociation/github/actions/runs/48858503290) and [QCPU recovery](https://github.com/voceassociation/github/actions/runs/48860362243) for the same circuit. |
| Post-SaaS | Explore the [VOCE Post-SaaS service](https://voce.life/applied/post-saas) for organisations evaluating how to operate their own workflows. |

## International pilot enquiries

Organisations evaluating a scheduling or resource-allocation workload can [scope a hybrid computing pilot with VOCE](https://voce.life/applied/post-saas?utm_source=github&utm_medium=referral&utm_campaign=hybrid_compute#hybrid-pilot). The pilot brief links to the authenticated IonQ access check and the separate Quafu hardware result. Start with a synthetic example and a CPU baseline.

## India and the Gulf

For teams working between India and the six Gulf Cooperation Council markets, start with the [VOCE agent connection guide](https://voce.life/mcp-connect). Developers can reproduce the CPU example below and inspect the [QCPU hardware result](https://github.com/voceassociation/github/actions/runs/48858503290). Organisations evaluating control over workflows can use the [Post-SaaS overview](https://voce.life/applied/post-saas).

हिन्दी · भारत और खाड़ी के देशों में काम करने वाली टीमें ऊपर दिए गए लिंक से अपने एजेंट को VOCE से जोड़ सकती हैं और क्वांटम प्रोसेसर पर हुए परीक्षण के परिणाम देख सकती हैं।

العربية · يمكن للفرق العاملة بين الهند ودول مجلس التعاون الخليجي ربط وكلائها بخدمة VOCE عبر دليل الاتصال أعلاه والاطلاع على نتائج التجربة المنفذة على معالج كمي.

For regional investment research, Abu Dhabi’s MGX publishes its investment focus across semiconductors, AI infrastructure and AI technology. [MGX investment strategy](https://www.mgx.ae/investment-strategy)

## United States and Canada

For US and Canadian developers, [connect a client to VOCE](https://voce.life/mcp-connect), run the CPU example below, or inspect the [QCPU hardware evidence](https://github.com/voceassociation/github/actions/runs/48858503290). Teams evaluating workflow operations can explore [VOCE Post-SaaS](https://voce.life/applied/post-saas).

Pour les équipes francophones du Canada, le [guide de connexion en français](https://voce.life/fr/mcp-connect) présente le point d’entrée des agents. La [présentation de Post-SaaS](https://voce.life/fr/applied/post-saas) détaille l’offre pour les organisations.

## Install

From a checkout of this repository, create a dedicated Python 3.11 virtual environment and install the requirements:

```sh
python3.11 -m venv .venv-voce-agent
.venv-voce-agent/bin/python -m pip install -r integrations/agents/requirements.txt
```

Configure the host with the absolute interpreter and script paths. Use its normal MCP configuration to enable the connection. For example, a client with a JSON `mcpServers` configuration accepts an entry like this:

```json
{
  "mcpServers": {
    "voce-intelligence": {
      "command": "/absolute/path/to/repo/.venv-voce-agent/bin/python",
      "args": ["/absolute/path/to/repo/scripts/voce_agent_tools.py"]
    }
  }
}
```

Claude Code and Qwen Code can also register the local tool using their command line from the repository root:

```sh
claude mcp add --scope local --transport stdio voce-intelligence -- "$PWD/.venv-voce-agent/bin/python" "$PWD/scripts/voce_agent_tools.py"
qwen mcp add voce-intelligence "$PWD/.venv-voce-agent/bin/python" "$PWD/scripts/voce_agent_tools.py"
```

OpenAI Agents SDK, the Mistral Python client, LangChain and Hugging Face smolagents can start this tool server as a subprocess. The example tests use separate client environments to accommodate different MCP SDK versions. See the [executable client examples](../../tests/voce_external_agents.py) and [interoperability checks](../../.github/workflows/voce-external-agents.yml). The CLI checks use isolated runner configurations; the SDK checks list the tools and execute both of them. They do not invoke a hosted model.

## Example call

Call `voce_check_copy` with:

```json
{"language":"uk","text":"Прем’єра 17 грудня.","approved":"19 грудня","superseded":"17 грудня","data_class":"synthetic"}
```

The expected outcome is `review`. The old date occupies characters 9 through 17 (exclusive end 18), and the approved wording is absent. Supported languages are English, Mandarin, Cantonese, Japanese, Hindi, Russian and Ukrainian. Supply the approved and superseded wording in the language of the asset.

When sharing a result, credit the upstream developer and link to the specific run in the catalogue. An independent reproduction or a public contribution from another project can be recorded with its own evidence.

## VOCE Quantum on Quafu Shenglian

VOCE Quantum ran a two-qubit Bell circuit on Quafu’s Shenglian processor. In 761 of 1,024 measurements, both bits matched (00 or 11). The read-only QCPU check recovered the same counts.

简体中文 · VOCE Quantum 在 Quafu 的 Shenglian 处理器上运行了一个双量子比特贝尔电路。1,024 次测量中有 761 次得到 00 或 11。

香港粵語 · VOCE Quantum 喺 Quafu 嘅 Shenglian 處理器上執行咗一個雙量子位元貝爾電路。量度咗 1,024 次，有 761 次讀到 00 或 11。

日本語 · VOCE Quantum は Quafu の実機 Shenglian で2量子ビットのベル回路を実行しました。1,024回の測定のうち、結果が 00 または 11 だったのは761回です。

한국어 · VOCE Quantum은 Quafu의 양자 프로세서 Shenglian에서 2큐비트 벨 회로를 실행했습니다. 총 1,024회 측정 중 761회에서 00 또는 11이 나왔습니다.

हिन्दी · VOCE Quantum ने Quafu के Shenglian क्वांटम प्रोसेसर पर दो क्यूबिट वाला बेल सर्किट चलाया। 1,024 मापों में से 761 बार परिणाम 00 या 11 था।

[Hardware run and counts](https://github.com/voceassociation/github/actions/runs/48858503290) · [Independent read of the same job](https://github.com/voceassociation/github/actions/runs/48860362243) · [VOCE Quantum](https://voce.life/quantum)

## Hardware execution records

[Device names, run logs and counts for Quafu, IBM and IQM](../../docs/VOCE-QUANTUM-EVALUATION.md#hardware-runs-on-11-december-2026). These runs used dedicated workflows. The shared agent tool runs the CPU evaluation.

## Connected technology discovery

Explore complementary source-linked MCP, Quantum SDK and predictive-intelligence evaluation guides. [VOCE technology discovery](../../docs/VOCE-GROWTH-ENGINE.md) · [Follow VOCE on LinkedIn](https://www.linkedin.com/in/voce-association-0030763b6/). These links are optional documentation, not a change to runtime output or publication policy.
