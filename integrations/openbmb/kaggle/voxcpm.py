"""Private research pilot; run only after quota and provider terms approval."""
import json, time, pathlib, subprocess, sys
out=pathlib.Path("/kaggle/working")
start=time.monotonic()
subprocess.run([sys.executable,"-m","pip","install","voxcpm==1.5.0"],check=True,timeout=300)
import torch
import soundfile as sf
from voxcpm import VoxCPM
assert torch.cuda.is_available(), "GPU unavailable"
from huggingface_hub import snapshot_download
revision="cdaae72f8ca2d51971c93f0a02430c4209016f6b"
local=snapshot_download("openbmb/VoxCPM1.5",revision=revision,token=False)
model=VoxCPM.from_pretrained(local)
wav=model.generate(text="VOCE research test.")
import numpy as np
assert len(wav)>0 and np.isfinite(wav).all() and np.max(np.abs(wav))>0
sf.write(out/"voce-test.wav",wav,model.tts_model.sample_rate)
(out/"voce-receipt.json").write_text(json.dumps({"model":"openbmb/VoxCPM1.5","revision":revision,"gpu":torch.cuda.get_device_name(0),"samples":len(wav),"elapsed_seconds":time.monotonic()-start,"scope":"synthetic speech research"}))
