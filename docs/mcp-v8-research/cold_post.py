"""Run at the client with Python 3 and curl >=8.7. No persistent state.
Each request starts a new process and connection. Resolver cache and isolate
state are unknown. A local pass never certifies another network or region.
"""
import ipaddress
import json
import subprocess
import tempfile
import uuid
from pathlib import Path

def probe(mode):
    token = uuid.uuid4().hex
    call = dict(jsonrpc="2.0", id=token, method="initialize",
                params=dict(protocolVersion="2025-06-18", capabilities={},
                            clientInfo=dict(name="voce-network-check", version="1")))
    with tempfile.TemporaryDirectory() as folder:
        body = Path(folder) / "body"
        args = ["curl", "-q", "-sS", "--max-time", "10", "--no-sessionid",
                "-H", "Content-Type: application/json",
                "-H", "Accept: application/json, text/event-stream",
                "--data-binary", json.dumps(call), "-o", str(body),
                "-w", "%{json}\\n%header{cf-ray}", "https://voce.life/mcp"]
        if mode != "auto":
            args.insert(2, "-" + mode)
        r = subprocess.run(args, capture_output=True, text=True)
        if r.returncode:
            return dict(mode=mode, curl_error=r.returncode, passed=False)
        stats, _, ray = r.stdout.partition("\n")
        c = json.loads(stats)
        addr = ipaddress.ip_address(c["remote_ip"])
        direct = (addr.is_global and c.get("proxy_used") == 0 and
                  c["num_connects"] == 1 and c["ssl_verify_result"] == 0 and
                  c["time_appconnect"] > 0 and mode in ("auto", str(addr.version)))
        try:
            doc = json.loads(body.read_bytes())
            valid = (c["http_code"] == 200 and doc.get("jsonrpc") == "2.0"
                     and doc.get("id") == token and "error" not in doc
                     and doc["result"]["protocolVersion"] == "2025-06-18"
                     and bool(doc["result"]["serverInfo"]["name"]))
        except (ValueError, KeyError, AttributeError, TypeError):
            valid = False
        row = dict(mode=mode, valid=valid, direct=direct, status=c["http_code"],
                   passed=bool(direct and valid and 0 < c["time_total"] < .065))
        if direct:
            row.update(ip_version=addr.version, colo=ray.strip().split("-")[-1],
                       dns_ms=round(c["time_namelookup"]*1000,3),
                       tcp_ms=round((c["time_connect"]-c["time_namelookup"])*1000,3),
                       tls_ms=round((c["time_appconnect"]-c["time_connect"])*1000,3),
                       total_ms=round(c["time_total"]*1000,3))
        return row

if __name__ == "__main__":
    rows = [probe(mode) for mode in ("auto","4","6")]
    print(json.dumps(rows, indent=2))
    raise SystemExit(0 if rows[0]["passed"] else 1)
