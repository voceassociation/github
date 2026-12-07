"""Synthetic editorial assets and one published Cantonese speech fixture."""
import hashlib
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen
import random
import re
import subprocess
import sys

ROOT = Path("media-evidence").resolve()
ROOT.mkdir(exist_ok=True)


def execute(label, job):
    job = {"dataClass": "synthetic", **job}
    path = ROOT / (label + ".json")
    path.write_text(json.dumps(job, ensure_ascii=False), encoding="utf-8")
    result = subprocess.run(["node", "scripts/voce_network.mjs", "check-media", str(path)],
                            text=True, capture_output=True)
    if result.returncode not in (0, 2):
        raise RuntimeError(result.stderr)
    report = json.loads(result.stdout)
    print(label, json.dumps(report, ensure_ascii=False), flush=True)
    (ROOT / (label + "-report.json")).write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")
    return report


def check_recording(label, job):
    wav = (ROOT / job["asset"]).resolve()
    print("INPUT", label, hashlib.sha256(wav.read_bytes()).hexdigest(), flush=True)
    if not os.environ.get("VOCE_VOXTRAL_BIN"):
        return execute(label, job)
    recording = subprocess.run([os.environ["VOCE_VOXTRAL_BIN"], "-d", os.environ["VOCE_VOXTRAL_DIR"],
                                "-i", str(wav)], text=True, capture_output=True, timeout=600, check=True)
    from voce_check_copy import check_copy
    extracted = recording.stdout.strip()
    report = {"engine": "Voxtral-Mini-4B-Realtime-2602", "extracted": extracted,
              "copy": check_copy({**job, "text": extracted, "dataClass": job.get("dataClass", "synthetic")})
              if extracted else {"status": "review", "issues": ["empty_extraction"]}}
    print(label, json.dumps(report, ensure_ascii=False), flush=True)
    (ROOT / (label + "-report.json")).write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")
    return report


def speech():
    directory = Path(os.environ["VOCE_SENSEVOICE_DIR"]).resolve()
    # Upstream human reference: the ferry adds a night sailing starting Friday.
    clip = directory / "test_wavs/yue-8.wav"
    job = dict(kind="speech-copy", asset=str(clip), language="yue", dataClass="public",
               approved="星期六", superseded="星期五", subtitleText="星期六開始增設夜間航班。")
    report = check_recording("ferry", job)
    print("FERRY Friday detected:", bool(report["copy"].get("superseded_matches")), flush=True)
    if not os.environ.get("VOCE_VOXTRAL_BIN"):
        assert report["subtitle"]["status"] == "pass" and report["status"] == "review"
        assert report["copy"]["superseded_matches"], report
    # Calendar date, distinct from the natural recording's weekday.
    subprocess.run(["espeak-ng", "-v", "yue", "-s", "125", "-w", str(ROOT / "date-original.wav"),
                    "十二月十七號。"], check=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(ROOT / "date-original.wav"),
                    "-ar", "16000", "-ac", "1", str(ROOT / "date.wav")], check=True)
    calendar = check_recording("date", dict(kind="speech-copy", asset="date.wav", language="yue",
                                 approved="十九", superseded="十七"))
    print("SYNTHETIC CALENDAR day-17 detected:", bool(calendar.get("copy", {}).get("superseded_matches")))


def ocr():
    from PIL import Image, ImageDraw, ImageFont
    page = Image.new("RGB", (760, 260), "white")
    draw = ImageDraw.Draw(page)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 32)
    for x, name, date in [(24, "ALBA", "17 May"), (415, "NORI", "21 June")]:
        draw.text((x, 35), name, fill="black", font=font)
        draw.text((x, 104), date, fill="black", font=font)
    page.save(ROOT / "page.png")
    arm = os.environ["VOCE_OCR_MODEL"]
    report = execute(arm, dict(kind="page-copy", asset="page.png", language="en",
                               approved="21 June", superseded="17 May"))
    text = report["extracted"]
    order = bool(re.search(r"ALBA(?:(?!NORI).)*17 May.*NORI.*21 June", text, re.S | re.I))
    print("PAGE", arm, "column-by-column reading order:", order,
          "both literal dates:", all(report.get("copy", {}).get(k) for k in ("approved_matches", "superseded_matches")))


def names():
    catalogue = ["मीरा", "रवि", "रानी", "अरुण"]
    for latin, expected in [("Meera", "मीरा"), ("Ravi", "रवि"), ("Rani", "रानी")]:
        if os.environ.get("VOCE_OCR_MODEL") == "ministral":
            prompt = ("Suggest up to five Hindi Devanagari transliterations of this Roman name: "
                      + latin + '. Return JSON only, with a list called "candidates".')
            body = {"model": "ministral", "messages": [{"role": "user", "content": prompt}],
                    "max_tokens": 150, "temperature": 0, "seed": 42}
            request = Request("http://127.0.0.1:8183/v1/chat/completions", data=json.dumps(body).encode(),
                              headers={"Content-Type": "application/json"})
            with urlopen(request, timeout=180) as response:
                raw = json.load(response)["choices"][0]["message"]["content"]
            cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip())
            try:
                candidates = json.loads(cleaned)["candidates"]
            except (KeyError, TypeError, ValueError):
                candidates = []
            if not isinstance(candidates, list):
                candidates = []
            result = {"raw": raw, "candidates": candidates[:5],
                      "catalogue_matches": [n for n in catalogue if n in candidates[:5]]}
            (ROOT / (latin + "-report.json")).write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
        else:
            result = execute(latin, dict(kind="hindi-name", language="hi", word=latin, catalogue=catalogue))
        print("NAME", latin, "expected", expected, "top-five", expected in result["candidates"],
              "catalogue matches", result["catalogue_matches"], flush=True)


def soundtrack():
    import numpy as np
    from scipy.io.wavfile import write
    # Seeded synthetic pieces with changing notes, harmonics, transients and rests.
    sr = 22050
    for name, seed in [("catalogue", 41), ("other", 72)]:
        rng = random.Random(seed)
        audio = np.zeros(32 * sr)
        for i in range(120):
            start = int(i * sr * .25)
            t = np.arange(int(sr * .45)) / sr
            hz = 110 * 2 ** (rng.randrange(36) / 12)
            event = sum(np.sin(2*np.pi*hz*k*t) / k for k in range(1, 5))
            audio[start:start+len(t)] += event * np.exp(-8*t)
        write(ROOT / (name + ".wav"), sr, (audio / max(abs(audio)) * 30000).astype("int16"))
    for label, src, speed in [("excerpt", "catalogue", 1), ("edit", "catalogue", 1.03), ("unrelated", "other", 1)]:
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", "5", "-t", "13", "-i",
                        str(ROOT / (src + ".wav")), "-af", f"atempo={speed}", str(ROOT / (label+".wav"))], check=True)
        result = execute(label, dict(kind="audio-match", reference="catalogue.wav", asset=label+".wav"))
        print("AUDIO", label, result["status"])
        if label != "edit":
            assert bool(result["matches"]) == (label == "excerpt"), result


sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
{"speech": speech, "page": ocr, "names": names, "soundtrack": soundtrack}[sys.argv[1]]()
