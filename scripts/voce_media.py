"""Local adapters for editorial evidence. Paths in a job are relative to its file."""
import base64
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from urllib.request import Request, urlopen
import wave

from voce_check_copy import check_copy


def asset(root, value):
    path = (root / value).resolve()
    if not path.is_file() or not 0 < path.stat().st_size <= 32 * 1024 * 1024:
        raise ValueError("Expected a nonempty local asset of at most 32 MiB")
    return path


def transcript(path, language):
    import numpy as np
    import sherpa_onnx
    model_dir = Path(os.environ["VOCE_SENSEVOICE_DIR"])
    with wave.open(str(path), "rb") as audio:
        if (audio.getnchannels(), audio.getsampwidth(), audio.getframerate()) != (1, 2, 16000):
            raise ValueError("Use a mono 16 kHz PCM16 WAV")
        if audio.getnframes() > 30 * 16000:
            raise ValueError("Split recordings into clips of at most 30 seconds")
        samples = np.frombuffer(audio.readframes(audio.getnframes()), dtype="<i2")
    engine = sherpa_onnx.OfflineRecognizer.from_sense_voice(
        model=str(model_dir / "model.int8.onnx"), tokens=str(model_dir / "tokens.txt"),
        language=language, use_itn=False, num_threads=2, provider="cpu")
    stream = engine.create_stream()
    stream.accept_waveform(16000, samples.astype("float32") / 32768)
    engine.decode_stream(stream)
    return stream.result.text.strip()


def read_image(path):
    payload = path.read_bytes()
    if not payload.startswith(b"\x89PNG\r\n\x1a\n") or len(payload) > 8 * 1024 * 1024:
        raise ValueError("Use a PNG page under 8 MiB")
    port = int(os.environ.get("VOCE_OCR_PORT", "8183"))
    model = os.environ.get("VOCE_OCR_MODEL", "olmocr")
    content = [{"type": "text", "text": "Transcribe this page exactly in reading order. Preserve which date belongs to each entry. Return only the page text."},
               {"type": "image_url", "image_url": {"url": "data:image/png;base64," + base64.b64encode(payload).decode()}}]
    body = {"model": model, "messages": [{"role": "user", "content": content}], "temperature": 0,
            "seed": 42, "max_tokens": 800}
    request = Request(f"http://127.0.0.1:{port}/v1/chat/completions", data=json.dumps(body).encode(),
                      headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=420) as response:
        return model, json.load(response)["choices"][0]["message"]["content"].strip()


def hindi_candidates(job):
    word = job["word"]
    if not re.fullmatch(r"[A-Za-z]{1,60}", word) or job["language"] != "hi":
        raise ValueError("Supply one Roman-alphabet name and language hi")
    root = Path(os.environ["VOCE_INDICXLIT_DIR"]).resolve()
    languages = "as bn brx gom gu hi kn ks mai ml mni mr ne or pa sa sd si ta te ur".split()
    args = ["fairseq-interactive", str(root / "corpus-bin"), "--path", str(root / "transformer/indicxlit.pt"),
            "--task", "translation_multi_simple_epoch", "--cpu", "--beam", "5", "--nbest", "5",
            "--source-lang", "en", "--target-lang", "hi", "--encoder-langtok", "tgt",
            "--lang-dict", str(root / "lang_list.txt"), "--lang-pairs", ",".join("en-" + l for l in languages)]
    run = subprocess.run(args, input=" ".join(word.lower()) + "\n", capture_output=True, text=True, timeout=120)
    if run.returncode:
        raise RuntimeError(run.stderr[-2000:])
    candidates = [line.split("\t", 2)[2].replace(" ", "") for line in run.stdout.splitlines() if line.startswith("H-0\t")]
    if not candidates:
        raise ValueError("IndicXlit returned no candidates")
    catalogue = job.get("catalogue", [])
    if not isinstance(catalogue, list) or not all(isinstance(entry, str) for entry in catalogue):
        raise ValueError("Provide catalogue spellings as a list of strings")
    return {"engine": "IndicXlit", "word": word, "language": "hi", "candidates": candidates,
            "catalogue_matches": [entry for entry in catalogue if entry in candidates]}


def fingerprint(reference, query):
    jar = Path(os.environ["VOCE_PANAKO_JAR"]).resolve(strict=True)
    with tempfile.TemporaryDirectory() as database:
        def run(mode, path):
            args = ["java", "--add-opens=java.base/java.nio=ALL-UNNAMED",
                    "--add-opens=java.base/sun.nio.ch=ALL-UNNAMED", "-jar", str(jar), mode,
                    "STRATEGY=PANAKO", "PANAKO_LMDB_FOLDER=" + database, str(path)]
            return subprocess.run(args, check=True, capture_output=True, text=True, timeout=180).stdout
        run("store", reference)
        output = run("query", query)
    rows = [[field.strip() for field in line.split(";")] for line in output.splitlines()]
    rows = [r for r in rows if len(r) == 13 and r[0].isdigit()]
    if not rows:
        raise RuntimeError("Panako returned no parseable query result: " + output[-800:])
    matches = [{"reference": reference.name, "reference_start_s": float(r[7]), "reference_end_s": float(r[8]),
                "score": float(r[9])} for r in rows if Path(r[5]).name == reference.name and float(r[9]) > 0]
    return {"engine": "Panako", "matches": matches, "status": "matched" if matches else "no_match"}


def run(job, root):
    if job.get("dataClass") not in ("public", "synthetic"):
        raise ValueError("Choose public or synthetic data")
    kind = job["kind"]
    if kind == "hindi-name":
        return hindi_candidates(job)
    path = asset(root, job["asset"])
    if kind == "audio-match":
        return fingerprint(asset(root, job["reference"]), path)
    if kind == "speech-copy" and job["language"] in ("yue", "zh", "en", "ja"):
        engine, extracted = "SenseVoice", transcript(path, job["language"])
    elif kind == "page-copy":
        engine, extracted = read_image(path)
    else:
        raise ValueError("Unsupported media task or speech language")
    copy = (check_copy({**job, "text": extracted}) if extracted else
            {"status": "review", "issues": ["empty_extraction"], "approved_matches": [], "superseded_matches": []})
    result = {"engine": engine, "extracted": extracted, "copy": copy}
    if "subtitleText" in job:
        if kind != "speech-copy":
            raise ValueError("Provide subtitleText only for speech-copy")
        subtitle = check_copy({**job, "text": job["subtitleText"]})
        result["subtitle"] = subtitle
        result["status"] = "review" if "review" in (copy["status"], subtitle["status"]) else "pass"
    return result


if __name__ == "__main__":
    source = Path(sys.argv[1])
    result = run(json.loads(source.read_text(encoding="utf-8")), source.resolve().parent)
    print(json.dumps(result, ensure_ascii=False))
    sys.exit(2 if result.get("status", result.get("copy", {}).get("status")) == "review" else 0)
