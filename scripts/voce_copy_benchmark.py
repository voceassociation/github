"""Paired CPU benchmark with fixed labels independent of the VOCE implementation."""
import json
import re
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.request import Request, urlopen

MODEL = "Ministral-3-8B-Instruct-2512-Q4_K_M"
# Each entry contains a source and the exact starting offsets of complete phrases.
CASES = [
    ("ru", "Дата: 21 марта.", "21 марта", "18 марта", [6], []),
    ("ru", "18 марта / 21 марта", "21 марта", "18 марта", [11], [0]),
    ("uk", "Вхід 18 березня.", "21 березня", "18 березня", [], [5]),
    ("uk", "п’ятниця, п’ятниця", "субота", "п’ятниця", [], [0, 10]),
    ("hi", "21 मार्च", "21 मार्च", "18 मार्च", [0], []),
    ("en", "Rooms 118 and 121.", "21", "18", [], []),
    ("ja", "日程：18日。", "21", "18", [], [3]),
    ("zh", "日期：21日。", "21", "18", [3], []),
    ("yue", "我哋去睇展覽。", "展覽", "音樂會", [4], []),
]
INSTRUCTION = (
    'Check the supplied synthetic copy for exact, case-sensitive, whole-token phrases. '
    'For zh/yue, match an exact label of two or more Han ideographs even inside a compound. '
    'For other phrases, a match cannot begin inside a number or word. Return JSON with approved_matches and '
    'superseded_matches, each an ordered list of every occurrence, empty if absent. Each item '
    'has text (verbatim), start (zero-based Unicode code points), end (exclusive). '
    'Judge only literal occurrences, even if negated. No explanation.'
)


def ministral(document):
    body = {"model": MODEL, "messages": [{"role": "system", "content": INSTRUCTION},
            {"role": "user", "content": json.dumps(document, ensure_ascii=False)}],
            "temperature": 0, "seed": 42, "max_tokens": 220,
            "response_format": {"type": "json_object"}}
    request = Request("http://127.0.0.1:8081/v1/chat/completions",
                      data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=180) as response:
        return json.load(response)["choices"][0]["message"]["content"]


def voce(document, path):
    path.write_text(json.dumps(document), encoding="utf-8")
    run = subprocess.run(["node", "scripts/voce_network.mjs", "check-copy", str(path)],
                         text=True, capture_output=True, timeout=180)
    if run.returncode not in (0, 2):
        raise RuntimeError(run.stderr)
    return run.stdout


def score(raw, expected):
    try:
        # Score the answer content. Accept one enclosing Markdown JSON fence for both arms.
        fenced = re.fullmatch(r"```(?:json)?\s*\n(.*?)\n\s*```", raw.strip(), re.I | re.S)
        parsed = json.loads(fenced.group(1) if fenced else raw)
    except (ValueError, TypeError):
        return False, False
    if not isinstance(parsed, dict) or any(not isinstance(parsed.get(k), list) for k in expected):
        return False, False
    counts = all(len(parsed[k]) == len(v) for k, v in expected.items())
    return counts, counts and all(parsed[k] == v for k, v in expected.items())


def run_benchmark():
    scores = {"voce": [0, 0], "ministral": [0, 0]}
    failures = []
    with tempfile.TemporaryDirectory() as tmp, open("copy-benchmark.jsonl", "w", encoding="utf-8") as log:
        for i, (lang, source, approved, old, current_positions, old_positions) in enumerate(CASES):
            document = dict(language=lang, text=source, approved=approved, superseded=old, dataClass="synthetic")
            expected = {}
            for key, phrase, positions in [("approved_matches", approved, current_positions),
                                           ("superseded_matches", old, old_positions)]:
                expected[key] = []
                for start in positions:
                    end = start + len(phrase)
                    assert source[start:end] == phrase, (lang, start, phrase)
                    expected[key].append(dict(start=start, end=end, text=phrase))
            for system in (["voce", "ministral"] if i % 2 == 0 else ["ministral", "voce"]):
                start_time = time.monotonic()
                try:
                    raw = voce(document, Path(tmp) / "copy.json") if system == "voce" else ministral(document)
                except (OSError, ValueError, KeyError, IndexError, RuntimeError, subprocess.SubprocessError) as exc:
                    failures.append((i, system, str(exc)))
                    raw = ""
                counts, exact = score(raw, expected)
                scores[system][0] += counts
                scores[system][1] += exact
                record = dict(case=i, system=system, document=document, expected=expected, raw=raw,
                              counts_correct=counts, exact_evidence=exact,
                              elapsed_ms=round((time.monotonic() - start_time) * 1000))
                log.write(json.dumps(record, ensure_ascii=False) + "\n")
                log.flush()
                print(i, lang, system, "counts", counts, "evidence", exact, flush=True)
    for system, (counts, exact) in scores.items():
        print(f"RESULT {system} cases={len(CASES)} counts={counts} exact_evidence={exact}", flush=True)
    if failures:
        raise RuntimeError(failures)


if __name__ == "__main__":
    run_benchmark()
