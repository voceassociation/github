"""Exercise the actual network CLI on clean, stale, mixed and ambiguous copy."""
import json
from pathlib import Path
import subprocess
import tempfile

cases = [
    ("ru", "Открытие 19 декабря.", "19 декабря", "17 декабря", 1, 0),
    ("uk", "Прем’єра 17 грудня. Повтор: 17 грудня.", "19 грудня", "17 грудня", 0, 2),
    ("uk", "Прем’єра в п’ятницю.", "п’ятницю", "четвер", 1, 0),
    ("ru", "17 декабря или 19 декабря?", "19 декабря", "17 декабря", 1, 1),
    ("hi", "उद्घाटन 19 दिसंबर को होगा।", "19 दिसंबर", "17 दिसंबर", 1, 0),
    ("en", "Room 117 opens today.", "19", "17", 0, 0),
    ("ja", "開幕は19日。", "19", "17", 1, 0),
    ("zh", "展览于17日开放。", "19", "17", 0, 1),
    ("yue", "我哋星期五去睇展覽。", "展覽", "博物館", 1, 0),
]

with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / "source.json"
    for language, source, approved, superseded, n_current, n_stale in cases:
        doc = dict(dataClass="synthetic", text=source, language=language,
                   approved=approved, superseded=superseded)
        path.write_text(json.dumps(doc), encoding="utf-8")
        run = subprocess.run(["node", "scripts/voce_network.mjs", "check-copy", str(path)],
                             capture_output=True, text=True)
        assert run.returncode in (0, 2), run.stderr
        report = json.loads(run.stdout)
        issues = (["superseded_present"] if n_stale else []) + ([] if n_current else ["approved_missing"])
        assert report["issues"] == issues, (language, report)
        assert run.returncode == (2 if issues else 0)
        for field, expected, count in [("approved_matches", approved, n_current),
                                       ("superseded_matches", superseded, n_stale)]:
            assert len(report[field]) == count, (language, report)
            for hit in report[field]:
                assert source[hit["start"]:hit["end"]] == hit["text"] == expected
        print(language, report["status"], n_current, "approved,", n_stale, "superseded")
