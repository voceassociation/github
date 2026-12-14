"""Synthetic research pilot; provider terms and dependencies must be approved."""
import json, time, pathlib, subprocess, sys
MODEL="minicpm"
NAME="openbmb/MiniCPM-V-4.7-1B"
REVISION="ad9bf379feb71204c888b22923d63322452407f9"
REQS=["transformers==5.18.0","accelerate"]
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

from importlib.metadata import version
assert version("transformers")=="5.18.0"
import torch
from PIL import Image, ImageDraw
from transformers import AutoModelForImageTextToText, AutoProcessor
name="openbmb/MiniCPM-V-4.7-1B"
revision="ad9bf379feb71204c888b22923d63322452407f9"
assert torch.cuda.is_available(), "GPU unavailable"
start=time.monotonic()
out=pathlib.Path("/kaggle/working")
processor=AutoProcessor.from_pretrained(local,local_files_only=True,trust_remote_code=False)
model=AutoModelForImageTextToText.from_pretrained(local,local_files_only=True,trust_remote_code=False,torch_dtype="auto",device_map={"":0}).eval()
results=[]
for color in ("red","blue"):
    image=Image.new("RGB",(448,448),"white")
    ImageDraw.Draw(image).rectangle((100,100,348,348),fill=color)
    path=out/(color+".png")
    image.save(path)
    messages=[{"role":"user","content":[{"type":"image","url":str(path)},{"type":"text","text":"What color is the square? Answer with one word."}]}]
    inputs=processor.apply_chat_template(messages,tokenize=True,add_generation_prompt=True,return_dict=True,return_tensors="pt",downsample_mode="16x",max_slice_nums=1,enable_thinking=False).to(model.device)
    with torch.inference_mode():
        ids=model.generate(**inputs,downsample_mode="16x",max_new_tokens=16,do_sample=False)
    answer=processor.batch_decode(ids[:,inputs.input_ids.shape[1]:],skip_special_tokens=True)[0].strip()
    results.append({"expected":color,"answer":answer,"passed":answer.lower().rstrip(".")==color})
(out/"minicpm-receipt.json").write_text(json.dumps({"model":name,"revision":revision,"gpu":torch.cuda.get_device_name(0),"results":results,"elapsed_seconds":time.monotonic()-start}))
assert all(r["passed"] for r in results),"Visual inference check failed"
