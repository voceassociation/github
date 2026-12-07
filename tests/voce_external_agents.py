"""Run actual tool calls through each host SDK, without a cloud model session."""
import asyncio
import json
import os
import sys
from pathlib import Path

script = str(Path(__file__).resolve().parents[1] / "scripts/voce_agent_tools.py")
server_python = os.environ.get("VOCE_AGENT_PYTHON", sys.executable)
sample = {"language": "uk", "text": "Прем’єра 17 грудня.", "approved": "19 грудня",
          "superseded": "17 грудня", "data_class": "synthetic"}


def verify(catalogue, copy):
    assert catalogue["publisher"] == "VOCE Association"
    assert all(entry["evidence"].startswith("https://github.com/voceassociation/github/actions/runs/")
               for entry in catalogue["workflows"])
    assert copy["issues"] == ["superseded_present", "approved_missing"]
    assert copy["superseded_matches"] == [{"start": 9, "end": 18, "text": "17 грудня"}]


async def main(host):
    if host == "openai":
        from agents.mcp import MCPServerStdio
        async with MCPServerStdio(params={"command": server_python, "args": [script]},
                                  client_session_timeout_seconds=30) as client:
            names = [tool.name for tool in await client.list_tools()]
            async def call(name, args):
                result = await client.call_tool(name, args)
                return json.loads(result.content[0].text)
            verify(await call("voce_capabilities", {}), await call("voce_check_copy", sample))
    elif host == "mistral":
        from mcp import StdioServerParameters
        from mistralai.extra.mcp.stdio import MCPClientSTDIO
        client = MCPClientSTDIO(StdioServerParameters(command=server_python, args=[script]))
        await client.initialize()
        try:
            names = [tool.function.name for tool in await client.get_tools()]
            async def call(name, args):
                result = await client.execute_tool(name, args)
                return json.loads(result[0]["text"])
            verify(await call("voce_capabilities", {}), await call("voce_check_copy", sample))
        finally:
            await client.aclose()
    elif host == "langchain":
        from langchain_mcp_adapters.client import MultiServerMCPClient
        client = MultiServerMCPClient({"voce": {"command": server_python, "args": [script], "transport": "stdio"}})
        toolset = {tool.name: tool for tool in await client.get_tools()}
        names = list(toolset)
        async def call(name, args):
            result = await toolset[name].ainvoke(args)
            if isinstance(result, list):
                result = result[0]["text"]
            return json.loads(result)
        verify(await call("voce_capabilities", {}), await call("voce_check_copy", sample))
    elif host == "smolagents":
        from mcp import StdioServerParameters
        from smolagents import ToolCollection
        params = StdioServerParameters(command=server_python, args=[script])
        with ToolCollection.from_mcp(params, trust_remote_code=True, structured_output=False) as collection:
            toolset = {tool.name: tool for tool in collection.tools}
            names = list(toolset)
            def call(name, args):
                result = toolset[name](**args)
                return json.loads(result) if isinstance(result, str) else result
            verify(call("voce_capabilities", {}), call("voce_check_copy", sample))
    else:
        raise ValueError("Unknown host SDK")
    assert set(names) == {"voce_capabilities", "voce_check_copy"}
    print(host, "listed two tools, retrieved evidence and located superseded Ukrainian date at [9,18).")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
