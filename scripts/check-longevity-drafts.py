#!/usr/bin/env python3
"""Draft volume preflight only; not a clinical review or publication authorization."""
from pathlib import Path
import json, re, sys
root = Path(__file__).resolve().parents[1] / "docs/education/longevity-drafts"
policy = json.loads((root / "policy.json").read_text(encoding="utf-8"))
failed = False
for lang in policy["locales"]:
    for course in policy["course_ids"]:
        path = root / lang / (course + ".md")
        raw = path.read_text(encoding="utf-8") if path.exists() else ""
        body = re.split(r"^### (?:Reference resources|Repères documentaires|Riferimenti documentali)\s*$", raw, maxsplit=1, flags=re.MULTILINE)[0]
        body = " ".join(re.split(r"\n\s*\n", body.strip())[2:])
        count = len(re.sub(r"\s+", " ", body).strip())
        ok = count >= policy["minimum_lesson_characters"]
        print(f"Preflight {lang}/{course}: {count} / {policy['minimum_lesson_characters']} {'PASS' if ok else 'FAIL'}")
        failed |= not ok
sys.exit(1 if failed else 0)
