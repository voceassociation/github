"""Private research pilot; run only after quota and provider terms approval."""
import json, time, pathlib, subprocess, sys
out=pathlib.Path("/kaggle/working")
start=time.monotonic()
MODEL="voxcpm"
NAME="openbmb/VoxCPM1.5"
REVISION="cdaae72f8ca2d51971c93f0a02430c4209016f6b"
REQS=["voxcpm==1.5.0"]
import os, hashlib
os.environ["HF_HUB_OFFLINE"]="1"
os.environ["TRANSFORMERS_OFFLINE"]="1"
root=pathlib.Path("/kaggle/input/voce-openbmb-"+MODEL+"-offline")
if not root.is_dir(): raise RuntimeError("Approved offline dataset missing")
manifest=json.loads((root/"manifest.json").read_text())
assert manifest["model"]==NAME and manifest["revision"]==REVISION
expected=set()
for item in manifest["files"]:
    rel=pathlib.PurePosixPath(item["path"])
    assert not rel.is_absolute() and ".." not in rel.parts
    f=root.joinpath(*rel.parts)
    assert f.is_file() and f.stat().st_size==item["bytes"]
    with f.open("rb") as stream: assert hashlib.file_digest(stream,"sha256").hexdigest()==item["sha256"]
    expected.add(str(rel))
assert {str(f.relative_to(root)) for f in root.rglob("*") if f.is_file() and f.name!="manifest.json"}==expected
subprocess.run([sys.executable,"-m","pip","install","--no-index","--find-links",str(root/"wheels"),*REQS],check=True,timeout=300)
local=str(root/"model")

import torch
import soundfile as sf
from voxcpm import VoxCPM
assert torch.cuda.is_available(), "GPU unavailable"
revision="cdaae72f8ca2d51971c93f0a02430c4209016f6b"
model=VoxCPM.from_pretrained(local)
wav=model.generate(text="VOCE research test.")
import numpy as np
assert len(wav)>0 and np.isfinite(wav).all() and np.max(np.abs(wav))>0
sf.write(out/"voce-test.wav",wav,model.tts_model.sample_rate)
(out/"voce-receipt.json").write_text(json.dumps({"model":"openbmb/VoxCPM1.5","revision":revision,"gpu":torch.cuda.get_device_name(0),"samples":len(wav),"elapsed_seconds":time.monotonic()-start,"scope":"synthetic speech research"}))
