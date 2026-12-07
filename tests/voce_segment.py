import json
import subprocess
from tempfile import TemporaryDirectory
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from voce_segment import segment

for language, source in {
    "zh":"展览将于星期五开放。",
    "yue":"我哋星期五去睇展覽。",
    "ja":"展示会は金曜日に始まります。",
    "hi":"प्रदर्शनी शुक्रवार को खुलेगी।",
    "ru":"Выставка в Москве откроется 19 декабря.",
    "uk":"Прем’єра в Києві відбудеться 19 грудня.",
    "en":"The exhibition opens on Friday."
}.items():
    doc = {"dataClass":"synthetic","text":source,"language":language}
    if language == "en":
        with TemporaryDirectory() as tmp:
            path = Path(tmp)/"source.json"
            path.write_text(json.dumps(doc),encoding="utf-8")
            output = json.loads(subprocess.check_output(["node","scripts/voce_network.mjs","segment",str(path)]))
    else:
        output = segment(doc)
    spans = output["spans"]
    assert len(spans)>1 and all(source[s["start"]:s["end"]]==s["text"] for s in spans)
    print(language,output["engine"],output["version"],len(spans),"aligned spans")
