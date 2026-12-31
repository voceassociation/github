"""Build offline research bundle on an internet-enabled staging machine."""
import argparse, hashlib, json, pathlib, subprocess, sys, shutil, zipfile
from huggingface_hub import snapshot_download
from voxcpm_wheelhouse import build as build_wheelhouse
from voxcpm import verify_model, MODEL_FILES
p=argparse.ArgumentParser()
p.add_argument("--output",required=True)
p.add_argument("--model",choices=["voxcpm","minicpm"],required=True)
p.add_argument("--max-bytes",type=int,required=True)
a=p.parse_args()
root=pathlib.Path(a.output).resolve()
root.mkdir(parents=True,exist_ok=False)
models={
 "voxcpm":("openbmb/VoxCPM1.5","cdaae72f8ca2d51971c93f0a02430c4209016f6b",["voxcpm==1.5.0"]),
 "minicpm":("openbmb/MiniCPM-V-4.7-1B","ad9bf379feb71204c888b22923d63322452407f9",["transformers==5.18.0","accelerate"])
}
name,revision,requirements=models[a.model]
# Run under the same Python version and platform as the destination.
if a.model=="voxcpm":
    build_wheelhouse(root/"runtime","cuda")
    snapshot_download(name,revision=revision,token=False,local_dir=root/"model",allow_patterns=[*MODEL_FILES,"README.md"])
    verify_model(root/"model")
else:
    subprocess.run([sys.executable,"-m","pip","download","--only-binary=:all:","--dest",str(root/"wheels"),*requirements],check=True,timeout=600)
    snapshot_download(name,revision=revision,token=False,local_dir=root/"model")
shutil.rmtree(root/"model"/".cache",ignore_errors=True)
wheel_dir=root/("runtime/wheels" if a.model=="voxcpm" else "wheels")
assert list(wheel_dir.glob("*.whl")), "Missing wheel files"
assert (root/"model"/"config.json").is_file(), "Missing model configuration"
files=[]
total=0
for f in sorted(root.rglob("*")):
    if not f.is_file(): continue
    size=f.stat().st_size
    total+=size
    if total>a.max_bytes: raise SystemExit("Bundle exceeds approved storage ceiling")
    with f.open("rb") as stream: digest=hashlib.file_digest(stream,"sha256").hexdigest()
    files.append({"path":str(f.relative_to(root)),"bytes":size,"sha256":digest})
(root/"manifest.json").write_text(json.dumps({"model":name,"revision":revision,"python":sys.version,"backend":"cuda" if a.model=="voxcpm" else "existing-runtime","total_bytes":total,"files":files},indent=2))
archive=root.parent/"offline-bundle.zip"
with zipfile.ZipFile(archive,"w",compression=zipfile.ZIP_STORED,allowZip64=True) as z:
    for f in sorted(root.rglob("*")):
        if f.is_file(): z.write(f,f.relative_to(root).as_posix())
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert set(z.namelist())=={x["path"] for x in files}|{"manifest.json"}
assert archive.stat().st_size<=a.max_bytes,"Archive exceeds storage ceiling"
print("Verified archive:",archive,archive.stat().st_size)
