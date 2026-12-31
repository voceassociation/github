"""VOCE VoxCPM 1.5 bounded synthetic TTS pilot; no external actions or voice cloning."""
import argparse
import hashlib
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from importlib.metadata import version

NAME="openbmb/VoxCPM1.5"
REVISION="cdaae72f8ca2d51971c93f0a02430c4209016f6b"
MODEL_FILES={
    "audiovae.pth": (346023712,"8160987a7f10acd4c49b72a9a3e974c0b5c1c786538cd4bcaac5f2df388c0f14"),
    "model.safetensors": (1603516600,"7e97ee2cd2ca891662f7da368921df08368a616410afe67461253e4dcd3823cc"),
    "config.json": (2831,"2459071497a422bf25fb0f47ff8bd30181dbf62ef7903b293bcff59a615eda26"),
    "tokenizer.json": (3676778,"63443666e076f48a575030d4861e5bdbf64b71632b48e75d4e867c46dd980aa5"),
    "tokenizer_config.json": (4952,"466575c55f0cf49530666c2e46ed14f26237dbd227ba7f4bb3bbec93df90edfc"),
    "special_tokens_map.json": (1632,"068594063e37662c02b21acf42ebb334ef6a74fb810e68a2368f88f08351de76"),
}
MAX_BYTES=10_000_000_000
TEXTS={"en":"VOCE research test.", "zh":"这是语音合成测试。"}
def require(condition,message):
    if not condition: raise ValueError(message)
def sha(path):
    with path.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def safe_path(value):
    require(isinstance(value,str) and value and "\\" not in value,"Unsafe filename")
    path=pathlib.PurePosixPath(value)
    require(not path.is_absolute() and ".." not in path.parts and str(path)==value and value!=".","Unsafe filename")
    return path
def verify_model(root):
    for name,(size,digest) in MODEL_FILES.items():
        p=root/name
        require(p.is_file() and not p.is_symlink() and p.stat().st_size==size and sha(p)==digest,"Pinned model mismatch: "+name)
def verify_bundle(root):
    manifest=json.loads((root/"manifest.json").read_text())
    require(manifest["model"]==NAME and manifest["revision"]==REVISION,"Model version mismatch")
    require(manifest.get("backend")=="cuda" and manifest["python"].split(".")[:2]==["3","12"] and sys.version_info[:2]==(3,12),"Bundle backend or Python ABI mismatch")
    expected=set()
    total=0
    for item in manifest["files"]:
        rel=safe_path(item["path"])
        f=root.joinpath(*rel.parts)
        require(str(rel) not in expected and f.is_file() and not f.is_symlink() and f.resolve().is_relative_to(root.resolve()),"Duplicate or missing bundle file")
        require(f.stat().st_size==item["bytes"] and sha(f)==item["sha256"],"Bundle hash mismatch: "+str(rel))
        total+=item["bytes"]
        require(total<=MAX_BYTES,"Bundle exceeds ceiling")
        expected.add(str(rel))
    actual={str(f.relative_to(root)) for f in root.rglob("*") if f.is_file() and f!=root/"manifest.json"}
    require(actual==expected and total==manifest["total_bytes"],"Bundle inventory mismatch")
    require("runtime/runtime-lock.txt" in expected and any(p.startswith("runtime/wheels/") for p in expected),"Locked wheelhouse missing")
    verify_model(root/"model")
    return root
def unpack(root,dest):
    archive=root/"offline-bundle.zip"
    if not archive.is_file():return root
    dest.mkdir(exist_ok=False)
    with zipfile.ZipFile(archive) as z:
        entries=z.infolist()
        require(len(entries)<=20000 and sum(i.file_size for i in entries)<=MAX_BYTES,"Archive exceeds ceiling")
        require(len({i.filename for i in entries})==len(entries),"Duplicate archive entry")
        for i in entries:
            rel=safe_path(i.filename)
            require(not i.is_dir() and (i.external_attr>>16)&0o170000 in (0,0o100000),"Nonregular archive entry")
            target=dest.joinpath(*rel.parts)
            target.parent.mkdir(parents=True,exist_ok=True)
            with z.open(i) as src,target.open("xb") as out:shutil.copyfileobj(src,out)
    return dest
def install_and_run(root,out):
    require(sys.version_info[:2]==(3,12),"Use a CPython 3.12 Kaggle image; do not install into another ABI")
    out.parent.mkdir(parents=True,exist_ok=True)
    require(not out.exists(),"Output already exists")
    # Do not leave unpacked weights or a multi-GB venv in Kaggle's collected outputs.
    with tempfile.TemporaryDirectory(dir=out.parent,prefix=".voxcpm-work-") as tmp:
        scratch=pathlib.Path(tmp)
        root=verify_bundle(unpack(root,scratch/"bundle"))
        env=scratch/"venv"
        subprocess.run([sys.executable,"-m","venv",str(env)],check=True,timeout=120)
        py=env/"bin/python"
        lock=root/"runtime/runtime-lock.txt"
        subprocess.run([str(py),"-m","pip","--isolated","install","--no-index","--require-hashes",
            "--find-links",str(root/"runtime/wheels"),"-r",str(lock)],check=True,timeout=600)
        subprocess.run([str(py),"-m","pip","check"],check=True,timeout=60)
        subprocess.run([str(py),str(pathlib.Path(__file__).resolve()),"--model-dir",str(root/"model"),
            "--output",str(out),"--device","cuda","--runtime-lock",str(lock)],check=True,timeout=900)
def draft_input(text_file,language,data_class):
    require(language in TEXTS and data_class in ("public","synthetic"),"Explicit supported language and public/synthetic classification required")
    require(text_file.is_file() and text_file.stat().st_size<=1024,"Missing or oversized text file")
    text=text_file.read_text(encoding="utf-8").strip()
    require(1<=len(text)<=80 and "\n" not in text,"Use one short sentence of 1–80 characters")
    return {language:text}

def synthesize(model_root,out,device,lock=None,texts=None,data_class="synthetic"):
    test_only=texts is None
    texts=TEXTS if test_only else texts
    verify_model(model_root)
    os.environ.update(HF_HUB_OFFLINE="1",TRANSFORMERS_OFFLINE="1",HF_HUB_DISABLE_TELEMETRY="1")
    if device=="cpu":os.environ["CUDA_VISIBLE_DEVICES"]=""
    # Fail closed on Python network attempts; native code remains governed by the host.
    def deny_network(event,args):
        if event in {"socket.connect","socket.getaddrinfo","socket.gethostbyname","socket.gethostbyaddr"}:
            raise RuntimeError("Network access forbidden during offline synthesis")
    sys.addaudithook(deny_network)
    import numpy as np
    import torch
    import torchaudio
    import soundfile as sf
    script_dir=pathlib.Path(__file__).resolve().parent
    sys.path[:]=[p for p in sys.path if pathlib.Path(p or ".").resolve()!=script_dir]
    from voxcpm import VoxCPM
    require(version("voxcpm")=="1.5.0" and version("funasr")=="1.4.29" and version("transformers")=="4.57.6","Unexpected model package versions")
    require(torch.__version__.split("+")[0]==torchaudio.__version__.split("+")[0]=="2.8.0","Torch/torchaudio mismatch")
    require(device=="cpu" or torch.cuda.is_available(),"GPU unavailable; no silent CPU fallback")
    if device=="cpu":torch.set_num_threads(min(8,os.cpu_count() or 1))
    # Use an isolated configuration view: retain original assets and bound the KV cache.
    dtype="bfloat16" if device=="cpu" or torch.cuda.is_bf16_supported() else "float32"
    start=time.monotonic()
    out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory(dir=out) as t:
        view=pathlib.Path(t)
        config=json.loads((model_root/"config.json").read_text())
        config.update(device=device,dtype=dtype,max_length=1024)
        (view/"config.json").write_text(json.dumps(config))
        config_digest=sha(view/"config.json")
        for name in MODEL_FILES:
            if name!="config.json":(view/name).symlink_to((model_root/name).resolve())
        torch.manual_seed(42)
        # The 1.5 API otherwise initializes an unbundled ModelScope denoiser.
        model=VoxCPM.from_pretrained(str(view),local_files_only=True,load_denoiser=False,optimize=False)
        require(str(model.tts_model.device)==device,"Unexpected execution backend")
        rate=int(model.tts_model.sample_rate)
        require(rate==44100,"Unexpected model sample rate")
        results=[]
        for language,text in texts.items():
            torch.manual_seed(42)
            tick=time.monotonic()
            with torch.inference_mode():
                wave=np.asarray(model.generate(text=text,normalize=False,denoise=False,
                    inference_timesteps=10,max_len=256,retry_badcase=False))
            require(wave.ndim==1 and 0.25<=len(wave)/rate<=25 and np.isfinite(wave).all(),"Invalid waveform")
            rms=float(np.sqrt(np.mean(wave.astype(np.float64)**2)))
            peak=float(np.max(np.abs(wave)))
            require(1e-4<=rms and 1e-3<=peak<=1.1,"Silent or invalid signal")
            path=out/(language+".wav")
            sf.write(path,wave,rate,subtype="PCM_16")
            info=sf.info(path)
            require(info.frames==len(wave) and info.samplerate==rate and info.channels==1,"WAV readback mismatch")
            seconds=time.monotonic()-tick
            results.append({"language":language,"input_sha256":hashlib.sha256(text.encode()).hexdigest(),
                "wav_sha256":sha(path),"samples":len(wave),"sample_rate":rate,"duration_seconds":len(wave)/rate,
                "rms":rms,"peak":peak,"elapsed_seconds":seconds,"real_time_factor":seconds/(len(wave)/rate)})
    receipt={"schema":"voce.voxcpm.synthetic.v1","model":NAME,"revision":REVISION,
        "model_weights_sha256":MODEL_FILES["model.safetensors"][1],"runtime_config_sha256":config_digest,
        "runtime_lock_sha256":sha(lock) if lock else None,"device":device,"dtype":dtype,
        "gpu":torch.cuda.get_device_name(0) if device=="cuda" else None,
        "torch":torch.__version__,"torchaudio":torchaudio.__version__,"cuda":torch.version.cuda,
        "package":version("voxcpm"),"python":sys.version,"seed":42,"results":results,
        "elapsed_seconds":time.monotonic()-start,"scope":"synthetic waveform integrity only" if test_only else "local draft-only speech",
        "data_class":data_class,"synthetic_test":test_only,
        "semantic_quality_verified":False,"production_ready":False,"publication_authorized":False,
        "provider_calls":0,"argos_verdict":None}
    (out/"voce-receipt.json").write_text(json.dumps(receipt,indent=2))
    print(json.dumps(receipt),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--model-dir",type=pathlib.Path)
    p.add_argument("--device",choices=["cpu","cuda"],default="cuda")
    p.add_argument("--output",type=pathlib.Path,default=pathlib.Path("/kaggle/working/voxcpm-run"))
    p.add_argument("--runtime-lock",type=pathlib.Path)
    p.add_argument("--text-file",type=pathlib.Path,help="Optional approved public/synthetic EN/ZH sentence; draft only")
    p.add_argument("--language",choices=["en","zh"])
    p.add_argument("--data-class",choices=["public","synthetic"])
    p.add_argument("--bundle",type=pathlib.Path,default=pathlib.Path("/kaggle/input/voce-openbmb-voxcpm-offline"))
    a=p.parse_args()
    if a.model_dir:
        texts=draft_input(a.text_file,a.language,a.data_class) if a.text_file else None
        require(bool(a.text_file)==bool(a.language)==bool(a.data_class),"Draft parameters must be supplied together")
        synthesize(a.model_dir,a.output,a.device,a.runtime_lock,texts,a.data_class or "synthetic")
    else:
        require(not (a.text_file or a.language or a.data_class),"Kaggle pilot accepts fixed synthetic fixtures only")
        require(a.device=="cuda" and a.bundle.is_dir(),"Approved CUDA offline dataset missing")
        install_and_run(a.bundle,a.output)
