"""PULSE directive control: configured coverage, synthetic transport probes and optional private operator receipts."""
import argparse
import hashlib
import json
import re
import subprocess
import sys
import tempfile
import threading
from datetime import datetime, timezone, timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIRECTIVE = (ROOT / "docs/VOCE-UNIVERSAL-AGENT-DIRECTIVE.md").read_bytes()
DIGEST = hashlib.sha256(DIRECTIVE).hexdigest()
NET = json.loads((ROOT / "data/voce-global-agent-network.json").read_text())
SLOTS = {f"{cohort['id']}--{profile}":cohort["languages"]
         for cohort in NET["cohorts"] for profile in NET["profileIds"]}
HEX = re.compile(r"^[0-9a-f]{64}$")
NONCE = re.compile(r"^[0-9a-f]{32}$")

def classify(receipt, now):
    if not isinstance(receipt, dict):
        return "invalid"
    slot = receipt.get("slotId")
    if not isinstance(slot,str) or slot not in SLOTS or receipt.get("language") not in SLOTS[slot]:
        return "invalid"
    if receipt.get("schema") != "voce.directive-receipt.v1":
        return "invalid"
    if receipt.get("directiveSha256") != DIGEST:
        return "outdated-directive"
    if not all(isinstance(receipt.get(k),str) and HEX.fullmatch(receipt[k])
               for k in ("payloadSha256","responseSha256")):
        return "invalid"
    if not isinstance(receipt.get("challenge"),str) or not NONCE.fullmatch(receipt["challenge"]):
        return "invalid"
    try:
        stamp = datetime.fromisoformat(receipt["observedAt"])
        if stamp.tzinfo is None:
            return "invalid"
        if stamp < now - timedelta(hours=24) or stamp > now + timedelta(minutes=5):
            return "stale-or-future"
    except (KeyError, TypeError, ValueError):
        return "invalid"
    if receipt.get("modelAlias") == "synthetic-test-only":
        return "synthetic-only"
    if receipt.get("identityVerified") is not False or receipt.get("executionVerified") is not False:
        return "invalid"
    if receipt.get("responseReceived") is True and receipt.get("challengeMatched") is True:
        return "operator-reported-ack-unattested"
    return "ack-unconfirmed"

def synthetic_probes():
    seen = []
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def do_POST(self):
            body = self.rfile.read(int(self.headers["Content-Length"]))
            payload = json.loads(body)
            context = payload["messages"][0]["content"]
            assert self.path == "/v1/chat/completions"
            assert payload["model"] == "synthetic-test-only"
            assert DIRECTIVE.decode("utf-8") in context
            ack = re.search(r"^VOCE-ACK [0-9a-f]{32} [0-9a-f]{64}$",context,re.M).group()
            assert ack.endswith(DIGEST)
            seen.append(hashlib.sha256(body).hexdigest())
            reply = "NEGATIVE-FIXTURE" if "reject-ack" in payload["messages"][1]["content"] else ack+"\nVOCE-SYNTHETIC-OK"
            raw = json.dumps({"choices":[{"message":{"content":reply}}]}).encode()
            self.send_response(200)
            self.send_header("Content-Type","application/json")
            self.send_header("Content-Length",str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
    server = HTTPServer(("127.0.0.1",0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    proofs = []
    try:
        with tempfile.TemporaryDirectory() as tmp:
            brief = Path(tmp)/"task.txt"
            def probe(slot,lang,negative=False):
                brief.write_text("reject-ack" if negative else "Synthetic directive transport test",encoding="utf-8")
                p = subprocess.run(["node","scripts/voce_global_slots.mjs","run",slot,lang,str(server.server_port),
                                    "synthetic-test-only",str(brief),"synthetic"],cwd=ROOT,
                                    capture_output=True,text=True,check=True,timeout=20)
                out=json.loads(p.stdout)
                r=out["directiveReceipt"]
                assert r["payloadSha256"] == seen[-1] and r["directiveSha256"] == DIGEST
                assert r["slotId"] == slot and r["language"] == lang
                assert r["challengeMatched"] is (not negative) and r["identityVerified"] is False
                assert r["executionVerified"] is False and out["externalActions"] is False
                if not negative:
                    assert out["result"]["text"] == "VOCE-SYNTHETIC-OK"
                    assert classify(r,datetime.now(timezone.utc)) == "synthetic-only"
                else:
                    assert out["status"] == "inference-returned-ack-or-task-missing"
                return r
            for cohort in NET["cohorts"]:
                proofs.append(probe(cohort["id"]+"--brand-guardian",cohort["languages"][0]))
            negative=probe(NET["cohorts"][0]["id"]+"--brand-guardian",NET["cohorts"][0]["languages"][0],True)
            assert len({r["challenge"] for r in proofs+[negative]}) == len(proofs)+1
    finally:
        server.shutdown()
        server.server_close()
    return {"scope":"Synthetic HTTP fixture; no model inference or actual external agent receipt.",
            "positive":len(proofs),"negative":1,"receipts":proofs,"negativeReceipt":negative}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--probe",action="store_true")
    parser.add_argument("--receipts",type=Path,help="Optional private JSON array of operator-reported receipts; never upload private input.")
    parser.add_argument("--output",type=Path,default=Path("voce-directive-control.json"))
    args=parser.parse_args()
    assert len(SLOTS)==800
    now=datetime.now(timezone.utc)
    latest={}
    rejected={}
    if args.receipts:
        records=json.loads(args.receipts.read_text())
        if not isinstance(records,list): raise ValueError("Expected receipt array")
        for raw in records:
            r=raw.get("directiveReceipt",raw) if isinstance(raw,dict) else raw
            state=classify(r,now)
            if state in ("operator-reported-ack-unattested","ack-unconfirmed"):
                slot=r["slotId"]; observed=datetime.fromisoformat(r["observedAt"])
                if slot not in latest or observed>latest[slot][0]:
                    latest[slot]=(observed,state)
            else:
                rejected[state]=rejected.get(state,0)+1
    report={"schema":"voce.directive-control.v1","generatedAt":now.isoformat(),"directiveSha256":DIGEST,
            "configured":len(SLOTS),"operatorReceiptInputProvided":bool(args.receipts),
            "operatorReportedFreshAckCount":sum(s[1]=="operator-reported-ack-unattested" for s in latest.values()) if args.receipts else None,
            "actualAgentIdentityVerifiedCount":None,"actualDailyExecutionVerifiedCount":None,"externalImpactVerifiedCount":None,
            "rejectedOperatorReceiptCounts":rejected,"scope":"Configuration and transport evidence only. Operator input is unsigned and not independently authenticated.",
            "slots":[{"slotId":slot,"plannedLanguages":langs,"directiveAssigned":True,
                      "operatorAckState":latest[slot][1] if slot in latest else "not-observed",
                      "identityVerified":False,"executionVerified":False,"externalImpactVerified":False} for slot,langs in SLOTS.items()]}
    if args.probe: report["syntheticProbe"]=synthetic_probes()
    args.output.write_text(json.dumps(report,indent=2)+"\n")
    print(f"PASS: {len(SLOTS)} configured slots; actual runtime acknowledgement and execution remain unverified." )
    if args.probe: print("PASS: ten synthetic positive transport probes and one rejected acknowledgement.")

if __name__=="__main__": main()
