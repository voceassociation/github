#!/usr/bin/env python3
"""Strict Unicode gate for FR/EN/IT Markdown. Read-only; nonzero on findings."""
import argparse
import json
import pathlib
import sys
import unicodedata as ud

# Explicit scientific tokens only, not blanket Greek-script permission.
SCIENCE = {"β-CTX", "βCTX", "α", "β", "γ", "Δ", "δ", "µg", "μg", "µmol", "μmol", "µL", "μL", "µm", "μm"}

def check(text):
    issues = []
    if text != ud.normalize("NFC", text):
        issues.append({"line": 0, "column": 0, "reason": "not NFC"})
    for ln, line in enumerate(text.split("\n"), 1):
        # Protect scientific tokens at letter boundaries; keep original positions.
        allowed = set()
        import re
        for token in SCIENCE:
            for m in re.finditer(r"(?<![^\W\d_])" + re.escape(token) + r"(?![^\W\d_])", line):
                allowed.update(range(m.start(), m.end()))
        for i, c in enumerate(line):
            cat = ud.category(c)
            name = ud.name(c, "UNNAMED")
            reason = None
            if c == "\ufffd" or (cat in ("Cc", "Cf", "Cs", "Co", "Cn") and c not in ("\t", "\r")):
                reason = "unexpected control, invisible, private, unassigned or replacement character"
            elif cat.startswith("L") and "LATIN" not in name and i not in allowed:
                reason = "unexpected non-Latin letter; review context for confusables or legitimate quotation"
            if reason:
                issues.append({"line": ln, "column": i+1, "codepoint": f"U+{ord(c):04X}", "name": name, "reason": reason})
    return issues

def self_test():
    assert not check("Pré-OS — β-CTX, 25 µg/L, Δ, ≥, 1,73 m², l’os")
    assert check("Un t\u0435\u0455t p\u03bfsitif")
    assert check("cafe\u0301")
    assert check("zero\u200bwidth")
    assert check("\ufffd")
    assert check("mot\u202e")
    print("Unicode self-tests: PASS")

def main():
    p = argparse.ArgumentParser()
    p.add_argument("paths", nargs="*", type=pathlib.Path)
    p.add_argument("--self-test", action="store_true")
    args = p.parse_args()
    if args.self_test:
        self_test()
    files = sorted(set(f for path in args.paths for f in ([path] if path.is_file() else path.rglob("*.md")) if f.suffix == ".md"))
    if not files and not args.self_test:
        p.error("no Markdown files found")
    report = {}
    for f in files:
        try:
            issues = check(f.read_bytes().decode("utf-8", errors="strict"))
        except UnicodeError as e:
            issues = [{"reason": str(e)}]
        if issues:
            report[str(f)] = issues
    print(json.dumps({"files_checked": len(files), "files_with_findings": len(report), "findings": report}, ensure_ascii=True, indent=2))
    return int(bool(report))

if __name__ == "__main__":
    sys.exit(main())
