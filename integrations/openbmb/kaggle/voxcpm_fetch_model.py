"""Fetch only the pinned public model artifacts; verify bytes before inference."""
import argparse
import hashlib
import pathlib
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from voxcpm import MODEL_FILES, NAME, REVISION, verify_model, require

def fetch_model(root):
    root=pathlib.Path(root)
    root.mkdir(parents=True,exist_ok=False)
    def one(row):
        name,(size,digest)=row
        dest=root/name
        url=f"https://huggingface.co/{NAME}/resolve/{REVISION}/{name}"
        h=hashlib.sha256()
        read=0
        with urllib.request.urlopen(url,timeout=90) as src,dest.open("xb") as dst:
            while True:
                data=src.read(1024*1024)
                if not data:break
                read+=len(data)
                require(read<=size,"Oversized model artifact: "+name)
                h.update(data)
                dst.write(data)
        require(read==size and h.hexdigest()==digest,"Model artifact failed validation: "+name)
        print("Verified pinned model artifact:",name,read,flush=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(one,MODEL_FILES.items()))
    verify_model(root)
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--output",required=True)
    a=p.parse_args()
    fetch_model(a.output)
