#!/usr/bin/env python3
"""VOCE PQC primitive adapter. OpenSSL >=3.5; no custom cryptography."""
import subprocess
import tempfile
from pathlib import Path
import hmac
import os

KEM = "ML-KEM-768"
SIGNATURES = ("ML-DSA-65", "SLH-DSA-SHA2-192s")

def run(*args):
    return subprocess.run(["openssl", *map(str,args)], check=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout

def generate(algorithm, private, public):
    if algorithm not in (KEM, *SIGNATURES):
        raise ValueError("Unsupported algorithm")
    # Exclusive creation; never overwrite an existing key.
    fd = os.open(private, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(run("genpkey", "-algorithm", algorithm))
    with open(public, "xb") as f:
        f.write(run("pkey", "-in", private, "-pubout"))

def encapsulate(public):
    with tempfile.TemporaryDirectory() as d:
        c, s = Path(d)/"ciphertext", Path(d)/"secret"
        run("pkeyutl", "-encap", "-pubin", "-inkey", public, "-out", c, "-secret", s)
        return c.read_bytes(), s.read_bytes()

def decapsulate(private, ciphertext):
    with tempfile.TemporaryDirectory() as d:
        c, s = Path(d)/"ciphertext", Path(d)/"secret"
        c.write_bytes(ciphertext)
        run("pkeyutl", "-decap", "-inkey", private, "-in", c, "-secret", s)
        return s.read_bytes()

def sign(private, message):
    with tempfile.TemporaryDirectory() as d:
        p = Path(d)/"message"
        p.write_bytes(message)
        return run("pkeyutl", "-sign", "-rawin", "-inkey", private, "-in", p)

def verify(public, message, signature):
    with tempfile.TemporaryDirectory() as d:
        p, s = Path(d)/"message", Path(d)/"signature"
        p.write_bytes(message)
        s.write_bytes(signature)
        try:
            run("pkeyutl", "-verify", "-rawin", "-pubin", "-inkey", public, "-in", p, "-sigfile", s)
            return True
        except subprocess.CalledProcessError:
            return False

def self_test():
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        for algorithm in (KEM, *SIGNATURES):
            private, public = root/(algorithm+".key"), root/(algorithm+".pub")
            generate(algorithm, private, public)
            if algorithm == KEM:
                ciphertext, secret = encapsulate(public)
                assert hmac.compare_digest(secret, decapsulate(private, ciphertext))
                altered = bytes([ciphertext[0]^1])+ciphertext[1:]
                assert not hmac.compare_digest(secret, decapsulate(private, altered))
            else:
                message = b"VOCE PQC test only"
                signature = sign(private, message)
                assert verify(public, message, signature)
                assert not verify(public, message+b"!", signature)
                assert not verify(public, message, bytes([signature[0]^1])+signature[1:])
            print(algorithm + " PASS (functional smoke test)")

if __name__ == "__main__":
    self_test()
