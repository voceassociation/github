"""Private research pilot. Requires reviewed model revision and dependencies."""
import os, json, time, pathlib, re
import torch
from PIL import Image, ImageDraw
from transformers import AutoModel, AutoTokenizer
revision=os.environ.get("VOCE_MINICPM_REVISION","")
assert re.fullmatch(r"[0-9a-f]{40}",revision), "Reviewed model revision required"
assert torch.cuda.is_available(), "GPU unavailable"
start=time.monotonic()
name="openbmb/MiniCPM-V-2_6"
image=Image.new("RGB",(448,448),"white")
ImageDraw.Draw(image).rectangle((100,100,348,348),fill="red")
model=AutoModel.from_pretrained(name,revision=revision,trust_remote_code=True,torch_dtype=torch.bfloat16).eval().cuda()
tokenizer=AutoTokenizer.from_pretrained(name,revision=revision,trust_remote_code=True)
with torch.inference_mode():
    answer=model.chat(image=None,msgs=[{"role":"user","content":[image,"What color is the square? Answer with one word."]}],tokenizer=tokenizer,sampling=False)
answer=str(answer)
passed=answer.strip().lower().rstrip(".")=="red"
pathlib.Path("/kaggle/working/minicpm-receipt.json").write_text(json.dumps({"model":name,"revision":revision,"gpu":torch.cuda.get_device_name(0),"answer":answer,"expected":"red","passed":passed,"elapsed_seconds":time.monotonic()-start}))
assert passed,"Visual inference check failed"
