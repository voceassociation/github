"""Read-only source inventory of cryptographic algorithm names in deployable files.

This finds review candidates, not negotiated TLS or live algorithm configuration.
No file contents, values, credentials, or matching lines are emitted.
"""
import json
import pathlib
import re
import subprocess
import sys


PATTERNS = {
    "classical_key_exchange": re.compile(r"\b(?:ECDH|X25519|DH|RSA)\b", re.I),
    "classical_signature": re.compile(r"\b(?:ECDSA|Ed25519|RSA-PSS|RS256|ES256)\b", re.I),
    "pqc_kem": re.compile(r"\b(?:ML[-_]?KEM|Kyber)\b", re.I),
    "pqc_signature": re.compile(r"\b(?:ML[-_]?DSA|SLH[-_]?DSA|Dilithium|SPHINCS)\b", re.I),
}
SUFFIXES = {".py", ".js", ".mjs", ".ts", ".json", ".toml", ".yml", ".yaml"}
MAX_BYTES = 1_000_000


def eligible(path):
    if path.as_posix() == "scripts/voce_crypto_inventory.py":
        return False
    if path.suffix not in SUFFIXES:
        return False
    parts = path.parts
    return (len(parts) == 1 and path.name in {"package.json", "pyproject.toml", "wrangler.toml"}
            or parts[0] in {"scripts", "integrations"}
            or len(parts) >= 2 and parts[:2] == (".github", "workflows"))


def inventory(root, paths):
    matches = {name: [] for name in PATTERNS}
    scanned = 0
    for name in sorted(paths):
        path = pathlib.PurePosixPath(name)
        if path.is_absolute() or ".." in path.parts or not eligible(path):
            continue
        actual = root.joinpath(*path.parts)
        if actual.is_symlink() or not actual.is_file() or actual.stat().st_size > MAX_BYTES:
            continue
        scanned += 1
        content = actual.read_text(encoding="utf-8", errors="replace")
        for category, pattern in PATTERNS.items():
            if pattern.search(content):
                matches[category].append(name)
    return {"scope": "tracked deployable source candidates only", "filesScanned": scanned,
            "candidatePaths": matches, "runtimeVerified": False, "pqcDeployed": False}


def tracked(root):
    output = subprocess.check_output(["git", "-C", str(root), "ls-files", "-z"],
                                     timeout=30)
    return [item.decode("utf-8", errors="replace") for item in output.split(b"\0") if item]


def main():
    root = pathlib.Path(__file__).resolve().parents[1]
    print(json.dumps(inventory(root, tracked(root)), sort_keys=True))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Crypto inventory failed ({type(exc).__name__}).", file=sys.stderr)
        sys.exit(1)
