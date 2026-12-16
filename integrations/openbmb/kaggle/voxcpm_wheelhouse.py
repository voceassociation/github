"""Resolve and build reproducible VoxCPM wheels on a credential-free Linux x86_64 host."""
import argparse
import hashlib
import json
import pathlib
import platform
import re
import subprocess
import sys
from urllib.parse import urlparse, unquote
from email.parser import Parser
from zipfile import ZipFile

BASE = ["voxcpm==1.5.0", "funasr==1.4.29", "transformers==4.57.6",
        "antlr4-python3-runtime==4.9.3", "hydra-core==1.3.2", "numpy<2.4"]
TORCH = "2.8.0"
CPU_WHEELS = {
    "torch": ("https://download-r2.pytorch.org/whl/cpu/torch-2.8.0%2Bcpu-cp312-cp312-manylinux_2_28_x86_64.whl", "cb9a8ba8137ab24e36bf1742cb79a1294bd374db570f09fc15a5e1318160db4e"),
    "torchaudio": ("https://download-r2.pytorch.org/whl/cpu/torchaudio-2.8.0%2Bcpu-cp312-cp312-manylinux_2_28_x86_64.whl", "9377faee65a290578280ac7f4884c3586253dac2ca28c60f458ff6efe86a6b05"),
}
SOURCE = {"argbind", "jieba", "editdistance", "oss2", "antlr4-python3-runtime", "crcmod"}
HOSTS = {"files.pythonhosted.org", "download.pytorch.org", "download-r2.pytorch.org"}
def normalized(name):
    return re.sub(r"[-_.]+", "-", name).lower()
def require(condition, message):
    if not condition:
        raise ValueError(message)
def pip(*args, timeout=900):
    subprocess.run([sys.executable,"-m","pip","--disable-pip-version-check","--isolated",*args],
                   check=True,timeout=timeout)
def sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()
def checked_entries(report):
    entries={}
    for row in report["install"]:
        meta=row["metadata"]
        name=normalized(meta["name"])
        require(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*",name),"Invalid package name")
        version=meta["version"]
        d=row["download_info"]
        u=urlparse(d["url"])
        digest=d.get("archive_info",{}).get("hashes",{}).get("sha256","")
        require(u.scheme=="https" and u.hostname in HOSTS and not u.username and not u.password and not u.fragment, "Unexpected artifact origin")
        require(re.fullmatch(r"[0-9a-f]{64}",digest) and re.fullmatch(r"[A-Za-z0-9_.+!\-]+",version), "Unpinned distribution")
        is_wheel=unquote(u.path).endswith(".whl")
        require(is_wheel or name in SOURCE, "Unapproved source distribution: "+name)
        require(name not in entries, "Duplicate distribution: "+name)
        entries[name]=(version,d["url"],digest,is_wheel)
    require({"voxcpm","funasr","antlr4-python3-runtime","torch","torchaudio","transformers"} <= entries.keys(), "Incomplete dependency closure")
    return entries
def build(root, backend, resolve_only=False, report_path=None):
    require(sys.version_info[:2]==(3,12) and platform.system()=="Linux" and platform.machine()=="x86_64", "VoxCPM reference target is CPython 3.12 Linux x86_64")
    root=pathlib.Path(root)
    root.mkdir(parents=True,exist_ok=False)
    wheels=root/"wheels"
    wheels.mkdir()
    report=root/"resolution.json"
    pair=TORCH+("+cpu" if backend=="cpu" else "")
    args=[*BASE,"torch=="+pair,"torchaudio=="+pair]
    indexes=["--index-url","https://pypi.org/simple"]
    if backend=="cpu":
        # Direct CPU wheel references prevent cross-index dependency confusion.
        args=[*BASE,*(f"{n} @ {u}#sha256={d}" for n,(u,d) in CPU_WHEELS.items())]
    frozen=pathlib.Path(report_path) if report_path else pathlib.Path(__file__).with_name("voxcpm-"+backend+"-resolution.json")
    expected=checked_entries(json.loads(frozen.read_text()))
    if resolve_only:
        # Prove the pinned closure still resolves against the index for the target ABI.
        constraints=root/"constraints.txt"
        constraints.write_text("".join(f"{n}=={v[0]}\n" for n,v in sorted(expected.items())))
        pip("install","--dry-run","--ignore-installed","--prefer-binary","--only-binary=:all:",
            "--no-binary="+",".join(sorted(SOURCE)),*indexes,"--constraint",str(constraints),"--report",str(report),*args)
    else:
        report.write_bytes(frozen.read_bytes())
    entries=checked_entries(json.loads(report.read_text()))
    require(entries==expected,"Pinned dependency closure has changed")
    for name,version in (("voxcpm","1.5.0"),("funasr","1.4.29"),("antlr4-python3-runtime","4.9.3"),
                         ("transformers","4.57.6"),("hydra-core","1.3.2"),("torch",pair),("torchaudio",pair)):
        require(entries[name][0]==version, "Unexpected pinned version: "+name)
    if backend=="cpu":
        for n,(url,digest) in CPU_WHEELS.items():
            require(entries[n][1:3]==(url,digest),"CPU wheel provenance mismatch")
    source_lock=root/"source-lock.txt"
    source_lock.write_text("".join(f"{name} @ {url} --hash=sha256:{digest}\n" for name,(_,url,digest,_) in sorted(entries.items())))
    print(json.dumps({"backend":backend,"packages":len(entries),"source_packages":[n for n,v in entries.items() if not v[3]],"scope":"resolution-only" if resolve_only else "wheel-build"}),flush=True)
    if resolve_only:
        return
    pip("wheel","--no-deps","--require-hashes",*indexes,"--wheel-dir",str(wheels),"-r",str(source_lock),timeout=1800)
    lock_wheels(root,entries,backend)
def lock_wheels(root,entries,backend):
    wheels=root/"wheels"
    built={}
    for path in sorted(wheels.glob("*.whl")):
        with ZipFile(path) as z:
            files=[n for n in z.namelist() if n.count("/")==1 and n.endswith(".dist-info/METADATA")]
            require(len(files)==1,"Unexpected wheel metadata")
            meta=Parser().parsestr(z.read(files[0]).decode())
        name=normalized(meta["Name"])
        require(name in entries and name not in built and meta["Version"]==entries[name][0], "Wheel identity mismatch "+name)
        digest=sha(path)
        if entries[name][3]:
            require(digest==entries[name][2],"Downloaded wheel hash mismatch "+name)
        built[name]=(meta["Version"],digest)
    require(built.keys()==entries.keys(),"Incomplete wheelhouse")
    (root/"runtime-lock.txt").write_text("".join(f"{n}=={v} --hash=sha256:{d}\n" for n,(v,d) in sorted(built.items())))
    print(json.dumps({"backend":backend,"wheels":len(built),"lock_sha256":sha(root/"runtime-lock.txt"),"scope":"wheelhouse-built"}),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--output",required=True)
    p.add_argument("--backend",choices=["cpu","cuda"],required=True)
    p.add_argument("--resolve-only",action="store_true")
    p.add_argument("--report",help="Reuse a resolved report from the same platform/backend")
    a=p.parse_args()
    build(a.output,a.backend,a.resolve_only,a.report)
