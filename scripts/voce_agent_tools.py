"""VOCE Intelligence tools for local MCP clients. Start with the configured Python."""
import json
from pathlib import Path
from typing import Literal

from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations

from voce_check_copy import check_copy

server = FastMCP("VOCE Intelligence")
readonly = ToolAnnotations(readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=False)
catalogue = Path(__file__).resolve().parents[1] / "integrations/agents/evidence.json"


@server.tool(annotations=readonly)
def voce_capabilities() -> dict:
    """List tested VOCE workflows, credited upstream projects, evidence and limits."""
    return json.loads(catalogue.read_text(encoding="utf-8"))


@server.tool(annotations=readonly)
def voce_check_copy(language: Literal["ru", "uk", "hi", "en", "ja", "zh", "yue"], text: str,
                    approved: str, superseded: str, data_class: Literal["public", "synthetic"]) -> dict:
    """Check public or synthetic copy for two exact localized phrases. Return source positions and review status."""
    return check_copy({"language": language, "text": text, "approved": approved,
                       "superseded": superseded, "dataClass": data_class})


if __name__ == "__main__":
    server.run(transport="stdio")
