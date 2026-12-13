"""Private research pilot; run only after quota and provider terms approval."""
import json, time, pathlib, subprocess, sys
out=pathlib.Path("/kaggle/working")
start=time.monotonic()
subprocess.run([sys.executable,"-m","pip","install","voxcpm"],check=True,timeout=300)
import torch
import soundfile as sf
from voxcpm import VoxCPM
assert torch.cuda.is_available(), "GPU unavailable"
model=VoxCPM.from_pretrained("openbmb/VoxCPM1.5")
wav=model.generate(text="VOCE research test.")
assert len(wav)>0
sf.write(out/"voce-test.wav",wav,model.tts_model.sample_rate)
(out/"voce-receipt.json").write_text(json.dumps({"model":"openbmb/VoxCPM1.5","gpu":torch.cuda.get_device_name(0),"samples":len(wav),"elapsed_seconds":time.monotonic()-start,"scope":"synthetic speech research"}))
