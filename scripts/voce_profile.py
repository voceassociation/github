"""Run a published VOCE profile with a user-operated local chat model."""
import argparse
import hashlib
import http.client
import json
import sys
import secrets
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "voce-connect"

def load_profile(profile_id, mode):
    catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
    profile = next((item for item in catalog["profiles"] if item["id"] == profile_id), None)
    if profile is None:
        raise ValueError("Unknown profile ID")
    data = (ROOT / "profiles" / (profile_id + ".txt")).read_bytes()
    if hashlib.sha256(data).hexdigest() != profile["sha256"]:
        raise ValueError("Profile does not match its catalogue digest")
    if mode == "full":
        content = data.decode("utf-8").replace("\r\n", "\n")
        parts = content.split("\n---\n", 1)
        if len(parts) != 2 or not content.startswith("---\n"):
            raise ValueError("Invalid profile header")
        role = parts[1].strip()
    elif mode == "summary":
        role = profile["summary"]
    else:
        raise ValueError("Unknown profile mode")
    return profile, role

def execute(profile_id, brief, mode, port, model, max_tokens, directive_slot=None, directive_language=None):
    if not brief.strip() or len(brief) > 12000:
        raise ValueError("The brief must contain 1 to 12000 characters")
    profile, role = load_profile(profile_id, mode)
    context = ("You are working as " + profile["name"] + ". Role reference:\n" + role +
               "\nThis is a text-only local session. Respond to the user's brief. "
               "No tools, credentials, or external actions are available.")
    receipt = None
    if directive_slot is not None:
        if not directive_slot.endswith("--" + profile_id) or not directive_language:
            raise ValueError("Invalid directive slot binding")
        directive = (ROOT.parent / "docs" / "VOCE-UNIVERSAL-AGENT-DIRECTIVE.md").read_bytes()
        digest = hashlib.sha256(directive).hexdigest()
        nonce = secrets.token_hex(16)
        ack = "VOCE-ACK " + nonce + " " + digest
        context += ("\n\nUniversal VOCE directive (apply within your existing permissions and user intent; no unsolicited promotion):\n"
                    + directive.decode("utf-8") + "\n\nFor transport acknowledgement only, begin your reply with this exact standalone line, then answer the brief:\n" + ack)
        receipt = {"schema":"voce.directive-receipt.v1","slotId":directive_slot,"language":directive_language,
                   "directiveSha256":digest,"challenge":nonce,"modelAlias":model,
                   "endpointKind":"operator-loopback-unattested","identityVerified":False,
                   "executionVerified":False,"externalImpactVerified":False}
    payload = {"model": model, "messages": [{"role":"system","content":context},
               {"role":"user","content":brief}], "temperature":0, "max_tokens":max_tokens}
    body = json.dumps(payload).encode("utf-8")
    if receipt is not None:
        receipt["payloadSha256"] = hashlib.sha256(body).hexdigest()
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=180)
    try:
        conn.request("POST", "/v1/chat/completions", body, {"Content-Type":"application/json"})
        res = conn.getresponse()
        if res.status != 200:
            raise ValueError(f"Local worker returned HTTP {res.status}. Check the model and context size.")
        response = json.load(res)
    finally:
        conn.close()
    reply = response["choices"][0]["message"]["content"]
    if not isinstance(reply, str) or not reply.strip():
        raise ValueError("Local worker returned an empty response")
    output = {"orchestrator":"VOCE Intelligence","profile":profile_id,"source":profile["source"],
              "mode":mode,"model":model,"text":reply}
    if receipt is not None:
        first, _, rest = reply.partition("\n")
        matched = secrets.compare_digest(first.strip(), ack)
        receipt.update({"observedAt":datetime.now(timezone.utc).isoformat(),
                        "responseSha256":hashlib.sha256(reply.encode("utf-8")).hexdigest(),
                        "responseReceived":True,"challengeMatched":matched,
                        "ackState":"challenge-matched-unattested" if matched else "challenge-missing-or-invalid",
                        "scope":"Transport response only; not proof of model identity, instruction adherence, real task execution or external impact."})
        output["directiveReceipt"] = receipt
        if matched:
            output["text"] = rest.strip()
    return output

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile")
    parser.add_argument("--port", required=True, type=int)
    parser.add_argument("--model", required=True)
    parser.add_argument("--mode", choices=["summary","full"], default="full")
    parser.add_argument("--directive-slot")
    parser.add_argument("--directive-language")
    parser.add_argument("--data-class", required=True, choices=["public","synthetic"])
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("Port must be between 1 and 65535")
    try:
        result = execute(args.profile, sys.stdin.read(12001), args.mode, args.port, args.model, 512, args.directive_slot, args.directive_language)
        print(json.dumps(result, ensure_ascii=False))
    except (OSError, ValueError, KeyError, IndexError, http.client.HTTPException) as error:
        parser.exit(1, str(error) + "\n")
