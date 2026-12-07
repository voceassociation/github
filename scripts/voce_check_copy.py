"""Locate approved and superseded wording in one localized public or synthetic asset."""
import json
from pathlib import Path
import sys
import unicodedata

from voce_segment import segment


def check_copy(document):
    approved = document.get("approved")
    superseded = document.get("superseded")
    for phrase in (approved, superseded):
        if not isinstance(phrase, str) or not phrase.strip() or phrase != phrase.strip():
            raise ValueError("Supply two nonempty literal phrases without surrounding whitespace")
    if approved == superseded:
        raise ValueError("The two phrases must differ")

    result = segment(document)
    starts = {span["start"] for span in result["spans"]}
    ends = {span["end"] for span in result["spans"]}
    source = document["text"]

    def occurrences(phrase):
        hits = []
        # Regional segmenters can merge a Han term with the preceding Cantonese verb.
        # Editors can explicitly search a multi-character Han label inside that compound.
        han_label = (document["language"] in ("yue", "zh") and len(phrase) >= 2
                     and all(unicodedata.name(c, "").startswith("CJK UNIFIED IDEOGRAPH-") for c in phrase))
        start = source.find(phrase)
        while start != -1:
            end = start + len(phrase)
            if han_label or (start in starts and end in ends):
                hits.append({"text": source[start:end], "start": start, "end": end})
            start = source.find(phrase, start + 1)
        return hits

    current = occurrences(approved)
    stale = occurrences(superseded)
    issues = []
    if stale:
        issues.append("superseded_present")
    if not current:
        issues.append("approved_missing")
    return {"language": result["language"], "engine": result["engine"], "version": result["version"],
            "offset_unit": result["offset_unit"], "status": "review" if issues else "pass",
            "issues": issues, "approved_matches": current, "superseded_matches": stale}


if __name__ == "__main__":
    document = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    report = check_copy(document)
    print(json.dumps(report, ensure_ascii=False))
    sys.exit(2 if report["issues"] else 0)
