import json
import datetime
import urllib.request
import urllib.error
from pathlib import Path

registry = json.loads(Path("pulse/registry.json").read_text())
results = []
for s in registry["services"]:
    result = {"id": s["id"], "url": s["url"], "verified": False}
    try:
        headers = {"User-Agent": "VOCE-Pulse/1.0"}
        data = None
        if s["probe"] == "mcp_initialize":
            headers.update({"Content-Type": "application/json", "Accept": "application/json, text/event-stream"})
            data = json.dumps({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"VOCE Pulse","version":"1.0"}}}).encode()
        with urllib.request.urlopen(urllib.request.Request(s["url"], data=data, headers=headers), timeout=15) as response:
            result["http_status"] = response.status
            if data:
                body = response.read(65536).decode("utf-8", errors="replace")
                payloads = [line[5:].strip() for line in body.splitlines() if line.startswith("data:")]
                if not payloads:
                    payloads = [body]
                for payload in payloads:
                    try:
                        obj = json.loads(payload)
                        value = obj.get("result", {})
                        if obj.get("id") == 1 and isinstance(value, dict) and value.get("protocolVersion") and value.get("serverInfo"):
                            result["verified"] = True
                    except (ValueError, AttributeError):
                        continue
            else:
                result["verified"] = 200 <= response.status < 300
    except Exception as e:
        result["error"] = str(e)
    results.append(result)
report = {"checked_at": datetime.datetime.now(datetime.timezone.utc).isoformat(), "targets": registry["targets"], "services": results, "registered_agent_records": len(registry["agents"]), "verified_agent_count": None, "verified_country_count": None, "note": "Service checks do not establish third-party agent integration or activity."}
Path("pulse-report.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
if not all(r["verified"] for r in results):
    raise SystemExit(1)
