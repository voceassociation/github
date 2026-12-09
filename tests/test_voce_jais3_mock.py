"""Local protocol smoke test; no Jais model is downloaded or invoked."""
import json
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
requests = []


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        assert self.path == "/v1/chat/completions"
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        requests.append(data)
        result = {"choices": [{"message": {"content": "هذه مسودة تجريبية، والمصادر تحتاج تحققاً."}}]}
        body = json.dumps(result, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_args):
        pass


with HTTPServer(("127.0.0.1", 0), Handler) as server, tempfile.TemporaryDirectory() as temp:
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    task = Path(temp) / "task.txt"
    task.write_text("لخّص هذا المثال الاصطناعي بالعربية.", encoding="utf-8")
    proc = subprocess.run(
        ["node", str(ROOT / "scripts/voce_jais3_gcc.mjs"), "run", str(server.server_port), str(task), "synthetic"],
        check=True, capture_output=True, text=True, timeout=30,
    )
    server.shutdown()

data = json.loads(proc.stdout)
assert data["id"] == "gcc-mena--language-translator"
assert data["language"] == "ar"
assert data["model"] == "inception42/Jais-3-0.9B"
assert data["qualityVerified"] is False and data["externalActions"] is False
assert len(requests) == 1
assert requests[0]["model"] == "inception42/Jais-3-0.9B"
assert requests[0]["messages"][0]["role"] == "system"
assert "No tools, credentials, or external actions" in requests[0]["messages"][0]["content"]
assert "Requested language: ar" in requests[0]["messages"][1]["content"]
assert data["result"]["text"].startswith("هذه مسودة")
print(json.dumps({"status": "passed", "scope": "local HTTP protocol mock, not model inference"}))
