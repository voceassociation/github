"""Bounded framework interoperability: Smolagents tool -> AgentScope MCP -> receipt."""
import asyncio, json, pathlib, subprocess, sys
from importlib.metadata import version
from smolagents import Tool
from agentscope.mcp import MCPClient, StdioMCPConfig

ROOT=pathlib.Path(__file__).resolve().parents[2]
class VOCEHubDiscovery(Tool):
    name="voce_hub_discovery"
    description="Find public Hugging Face model metadata through the VOCE allowlisted bridge."
    inputs={"query":{"type":"string","description":"Bounded model search term."}}
    output_type="string"
    def forward(self, query: str) -> str:
        if query not in {"Qwen","sarvamai","SmolLM2"}:
            raise ValueError("Not an approved pilot query")
        raw=subprocess.check_output(["node",str(ROOT/"integrations/huggingface/hub-bridge.mjs"),"models",query],timeout=25,text=True)
        entries=json.loads(raw)
        if not entries:
            raise ValueError("No public metadata")
        return json.dumps(entries)

async def main():
    discovery=VOCEHubDiscovery()
    client=MCPClient(name="voce-quantum",is_stateful=True,mcp_config=StdioMCPConfig(command=sys.executable,args=[str(ROOT/"scripts/voce_quantum_mcp.py")]))
    await client.connect()
    receipts=[]
    try:
        tools=await client.list_tools()
        fn=next(t for t in tools if t.name.endswith("voce_quantum_reference"))
        for slot,query in [("gcc-mena--evidence-collector","Qwen"),("east-asia--documentation-engineer","sarvamai"),("africa-north-west--content-quality-editor","SmolLM2")]:
            models=json.loads(str(discovery(query=query)))
            raw=await fn(provider="local-cpu",vertices=3,edges=[[0,1],[1,2],[0,2]],data_class="synthetic")
            q=json.loads(next(b.text for b in raw.content if hasattr(b,"text")))
            assert q["reference"]["classical"]["optimum"]==2 and q["remoteSubmission"] is False
            receipts.append({"slotId":slot,"mission":"public-model-discovery-and-cpu-reference","status":"tools-executed","smolagents":version("smolagents"),"agentscope":version("agentscope"),"models":len(models),"optimum":2,"processor":"local-cpu","inferencePerformed":False,"remoteSubmission":False})
    finally:
        await client.close()
    pathlib.Path("voce-federation-receipts.json").write_text(json.dumps(receipts,indent=2))
    print(json.dumps({"frameworkToolReceipts":len(receipts),"modelInference":0,"externalAgents":0,"physicalQpu":0}))
    assert len(receipts)==3
asyncio.run(main())
