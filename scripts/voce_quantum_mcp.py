"""Local research-only quantum tool. No model, cloud submission, credentials or patient data."""
import json
import subprocess
import shutil
import tempfile
from pathlib import Path
from typing import Literal
from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations

server = FastMCP("VOCE Quantum Research")
root = Path(__file__).resolve().parents[1]

@server.tool(annotations=ToolAnnotations(readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=False))
def voce_quantum_reference(provider: Literal["local-cpu","ibm-quantum","aws-braket","origin-quantum"],
                           vertices: int, edges: list[list[int]],
                           data_class: Literal["public","synthetic"]) -> dict:
    """Compare exact MaxCut and ideal QAOA on a small public/synthetic graph. Export a circuit; no remote execution."""
    if type(vertices) is not int or not 2 <= vertices <= 8 or not 1 <= len(edges) <= 28:
        raise ValueError("Expected bounded graph")
    job = {"dataClass": data_class, "vertices": vertices, "edges": edges}
    with tempfile.TemporaryDirectory(prefix="voce-quantum-") as tmp:
        path = Path(tmp) / "graph.json"
        path.write_text(json.dumps(job), encoding="utf-8")
        node = shutil.which("node")
        if not node:
            raise RuntimeError("Node.js required")
        result = subprocess.run([node, str(root/"scripts/voce_quantum_gateway.mjs"), provider, str(path)],
                                capture_output=True, text=True, check=True, timeout=15)
        out = json.loads(result.stdout)
        if out["remoteSubmission"] or out["providerCalls"] or out["additionalProviderCost"]:
            raise RuntimeError("Unexpected remote execution")
        return out

if __name__ == "__main__":
    server.run(transport="stdio")
