"""Offline ARGOS reference test only. No access to deployment credentials or real trust roots."""
import json, sqlite3, tempfile, unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.exceptions import InvalidSignature

SHA = 'bed95c08d23cc5549e6fabdb8fb23bb70ed802a1'
SCOPE = dict(repo="voceassociation/github", sha=SHA, target="github", environment="production",
             decision="APPROVE", protocol="ARGOS-test-only-v1")
def wire(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()

class Fixture(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.db = str(Path(tmp.name) / "fixture.sqlite")
        with sqlite3.connect(self.db) as db:
            db.execute("create table used(nonce text primary key)")
            db.execute("create table revoked(kid text primary key)")
        self.key = Ed25519PrivateKey.generate()
        self.registry = {"fixture": self.key.public_key()}
        self.msg = dict(SCOPE, kid="fixture", nonce="sample", issued=100, expires=160)
        self.sig = self.key.sign(wire(self.msg))

    def simulate(self, msg, signature, now=120):
        if set(msg)!=set(self.msg) or any(msg.get(k)!=v for k,v in SCOPE.items()):
            return False
        if not self.registry or msg["kid"] not in self.registry or not msg["nonce"]:
            return False
        if not msg["issued"]<=now<msg["expires"]<=msg["issued"]+300:
            return False
        try:
            self.registry[msg["kid"]].verify(signature, wire(msg))
            with sqlite3.connect(self.db, timeout=10) as db:
                db.execute("begin immediate")
                if db.execute("select 1 from revoked where kid=?", (msg["kid"],)).fetchone():
                    return False
                db.execute("insert into used values (?)", (msg["nonce"],))
            return True
        except (InvalidSignature, sqlite3.Error):
            return False

    def test_scope(self):
        for field in SCOPE:
            m = dict(self.msg, **{field:"different"})
            self.assertFalse(self.simulate(m, self.key.sign(wire(m))),field)
    def test_unsigned_tampered_wrong_key(self):
        for sig in (b"", self.sig[:-1], Ed25519PrivateKey.generate().sign(wire(self.msg))):
            self.assertFalse(self.simulate(self.msg,sig))
        self.assertFalse(self.simulate(dict(self.msg,nonce="altered"),self.sig))
    def test_missing_registry(self):
        self.registry = {}
        self.assertFalse(self.simulate(self.msg,self.sig))
    def test_revoked_after_signature(self):
        with sqlite3.connect(self.db) as db:
            db.execute("insert into revoked values ('fixture')")
        self.assertFalse(self.simulate(self.msg,self.sig))
    def test_expired_or_future(self):
        for now in (99,160,161):
            self.assertFalse(self.simulate(self.msg,self.sig,now))
    def test_concurrent_and_durable_replay(self):
        with ThreadPoolExecutor(8) as pool:
            self.assertEqual(sum(pool.map(lambda _:self.simulate(self.msg,self.sig),range(16))),1)
        self.assertFalse(self.simulate(self.msg,self.sig))
    def test_missing_ledger(self):
        Path(self.db).unlink()
        self.assertFalse(self.simulate(self.msg,self.sig))

if __name__ == "__main__":
    unittest.main(verbosity=2)
