"""Run from an independent, read-only installation on one protected Linux host."""
import base64, hashlib, json, os, re, socket, socketserver, sqlite3, stat, struct, sys, time
from datetime import datetime
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

PIN = "819deea2db70ddf58efa9e15b07b746299f2b1916c7c906dd4be6583800b783c"
REPO = "voceassociation/github"
TARGETS = {"github", "voce-agent-federation", "voce-compute-trial", "voce-pqc-staging"}
LIMIT = 131072

def require(ok):
    if not ok:
        raise ValueError("release denied")

def unique(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs))
    return obj

def parse(raw):
    require(0 < len(raw) <= LIMIT)
    return json.loads(raw, object_pairs_hook=unique, parse_constant=lambda _: require(False))

def hexadecimal(s, size):
    require(type(s) is str and re.fullmatch("[a-f0-9]{"+size+"}", s))

def date(s):
    require(re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z", s))
    return datetime.fromisoformat(s.replace("Z","+00:00")).timestamp()

def secure(path):
    info = path.lstat()
    require(info.st_uid == os.geteuid() and not info.st_mode & 0o077)
    return info

def read(path):
    require(stat.S_ISREG(secure(path).st_mode))
    with path.open('rb') as f:
        raw = f.read(LIMIT+1)
    require(0 < len(raw) <= LIMIT)
    return raw

def controls(root):
    # File supplied by a protected attestor, never by the candidate, caller or signer.
    c = parse(read(root/'trust.json'))
    require(type(c["active"]) is bool and c["fingerprint"] == PIN)
    require(type(c["epoch"]) is int and c["epoch"] > 0)
    require(type(c["checked"]) is int and type(c["validUntil"]) is int)
    require(c["checked"] <= time.time() < c["validUntil"] <= c["checked"]+300)
    hexadecimal(c["ledgerCommit"], "40")
    require(type(c["revokedKeys"]) is list and type(c["revokedNonces"]) is list)
    for key in c["revokedKeys"]:
        hexadecimal(key,"64")
    for nonce in c["revokedNonces"]:
        hexadecimal(nonce,"32,64")

    return c

def check(root, request, c):
    expected = c["release"]
    require(set(expected)==set("repository pr headSha baseSha scope ci target artifactSha256".split()))
    require(expected["repository"]==REPO and type(expected["pr"]) is int and expected["pr"]>0)
    require(expected["target"] in TARGETS)
    require(type(expected["scope"]) is str and re.fullmatch("[a-z0-9-]{3,100}",expected["scope"]))
    # This legacy single-signature service cannot authorize MCP PR 171.
    # That release requires the independent dual-signature authority and publisher.
    require(expected["scope"]=="durable-rotation-release" and expected["pr"]==152
            and expected["target"]=="voce-agent-federation")
    require(set(request)=={"operation","pr","headSha","baseSha","target","artifactSha256"})
    require(request["operation"] in ("verify","consume") and type(request["pr"]) is int)
    for name in request.keys()-{"operation"}:
        require(request[name]==expected[name])
    for name in ("headSha","baseSha"):
        hexadecimal(expected[name],"40")
    hexadecimal(expected["artifactSha256"],"64")
    # Snapshot directory populated by the protected runner at an immutable ledger pin.
    path=root/'ledger'/c["ledgerCommit"]/'verdicts'/str(expected["pr"])/(expected["headSha"]+'.json')
    envelope=parse(read(path))
    require(set(envelope)=={"payload","signature"})
    msg=envelope["payload"].encode("utf-8")
    sig=envelope["signature"]
    require(len(msg)<=65536 and re.fullmatch('[A-Za-z0-9_-]{86}',sig))
    raw=base64.urlsafe_b64decode(sig+'==')
    require(base64.urlsafe_b64encode(raw).decode().rstrip('=')==sig)
    key=serialization.load_pem_public_key(read(root/'public.pem'))
    require(isinstance(key,Ed25519PublicKey))
    der=key.public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
    require(hashlib.sha256(der).hexdigest()==PIN)
    key.verify(raw,msg)
    v=parse(msg)
    require(set(v)==set("schema repository pr headSha baseSha scope verdict anomalies ci evidence nonce issuedAt expiresAt".split()))
    require(v["schema"]=="voce-argos-release-v1" and v["verdict"]=="PASS" and v["anomalies"]==[])
    require(type(v["pr"]) is int)
    for name in ("repository","pr","headSha","baseSha","scope","ci"):
        require(v[name]==expected[name])
    ci=v["ci"]
    require(type(ci) is list and len(ci)>=2)
    ids=set()
    for entry in ci:
        require(set(entry)=={"runId","conclusion","artifactSha256"})
        require(type(entry["runId"]) in (int,str) and re.fullmatch("[1-9][0-9]*", str(entry["runId"])))
        ids.add(str(entry["runId"]))
        require(entry["conclusion"]=="success")
        hexadecimal(entry["artifactSha256"],"64")
    require(len(ids)==len(ci) and any(x["artifactSha256"]==expected["artifactSha256"] for x in ci))
    require(type(v["evidence"]) is list and v["evidence"] and all(re.fullmatch(r'https://github\.com/voceassociation/github/[^\s]+',x) for x in v["evidence"]))
    hexadecimal(v["nonce"],"32,64")
    require(v["nonce"] not in c["revokedNonces"])
    issued,expires=date(v["issuedAt"]),date(v["expiresAt"])
    require(issued<=time.time()<expires<=issued+86400)
    return v, hashlib.sha256(msg).hexdigest()

def init(root):
    # Explicit provisioning only. Never recreate a missing DB during startup.
    path=root/'state.sqlite'
    os.close(os.open(path,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600))
    db=sqlite3.connect(path)
    db.executescript("""CREATE TABLE used(nonce TEXT PRIMARY KEY,digest TEXT UNIQUE,head TEXT,target TEXT,used INTEGER);
    CREATE TABLE watermark(id INTEGER PRIMARY KEY,epoch INTEGER,trust TEXT);
    INSERT INTO watermark VALUES(1,0,'');""")
    db.close()

def decide(root,request):
    path=root/'state.sqlite'
    require(stat.S_ISREG(secure(path).st_mode))
    db=sqlite3.connect(path.as_uri()+"?mode=rw",uri=True,timeout=4)
    try:
        db.execute('PRAGMA synchronous=FULL')
        db.execute('BEGIN IMMEDIATE')
        c=controls(root)
        epoch,digest=db.execute('SELECT epoch,trust FROM watermark WHERE id=1').fetchone()
        h=hashlib.sha256(json.dumps(c,sort_keys=True).encode()).hexdigest()
        require(c["epoch"]>epoch or (c["epoch"]==epoch and digest==h))
        # Persist newer revocation epochs even when authorization is denied.
        db.execute('UPDATE watermark SET epoch=?,trust=? WHERE id=1',(c["epoch"],h))
        db.commit()
        db.execute('BEGIN IMMEDIATE')
        require(db.execute('SELECT epoch,trust FROM watermark WHERE id=1').fetchone()==(c["epoch"],h))
        require(c["active"] and PIN not in c["revokedKeys"])
        v,proof=check(root,request,c)
        require(not db.execute('SELECT 1 FROM used WHERE nonce=?',(v["nonce"],)).fetchone())
        require(controls(root)==c and time.time()<date(v["expiresAt"]))
        if request["operation"]=="consume":
            db.execute('INSERT INTO used VALUES(?,?,?,?,?)',(v["nonce"],proof,v["headSha"],request["target"],int(time.time())))
        db.commit()
        return {"decision":"consumed" if request["operation"]=="consume" else "verified","digest":proof}
    finally:
        db.close()

class Handler(socketserver.StreamRequestHandler):
    def handle(self):
        try:
            self.request.settimeout(3)
            _,uid,_=struct.unpack("3i",self.request.getsockopt(socket.SOL_SOCKET,socket.SO_PEERCRED,12))
            require(uid==os.geteuid())
            result=decide(self.server.root,parse(self.rfile.readline(4097)))
        except Exception:
            result={"decision":"denied"}
        self.wfile.write(json.dumps(result).encode()+b'\n')

if __name__=="__main__":
    os.umask(0o077)
    mode,folder=sys.argv[1:]
    root=Path(folder).absolute()
    require(stat.S_ISDIR(secure(root).st_mode))
    if mode=="stdio":
        try:
            result=decide(root,parse(sys.stdin.buffer.readline(4097)))
        except Exception:
            result={"decision":"denied"}
        print(json.dumps(result))
    elif mode=="init":
        init(root)
    else:
        require(mode=="serve")
        sock=root/'argos.sock'
        if sock.exists():
            require(stat.S_ISSOCK(secure(sock).st_mode))
            with socket.socket(socket.AF_UNIX) as probe:
                try:
                    probe.connect(str(sock))
                except ConnectionRefusedError:
                    sock.unlink()
                else:
                    raise RuntimeError("already running")
        with socketserver.UnixStreamServer(str(sock),Handler) as server:
            server.root=root
            server.serve_forever()
