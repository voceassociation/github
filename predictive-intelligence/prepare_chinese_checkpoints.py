"""Explicit download of the pinned public snapshots; never executes their code."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',required=True,type=Path)
    args=parser.parse_args()
    lock=json.loads(Path(__file__).with_name('chinese-model-lock.json').read_text())
    for model in lock.values():
        source,rev=model['source'],model['revision']
        root=args.output/source.split('/')[-1]
        root.mkdir(parents=True,exist_ok=True)
        for filename,digest in model['files'].items():
            path=root/filename
            if path.exists():
                with path.open('rb') as stream:
                    if hashlib.file_digest(stream,'sha256').hexdigest()==digest: continue
            tmp=path.with_suffix(path.suffix+'.partial')
            h=hashlib.sha256();total=0
            limit=400_000_000 if filename.endswith('.safetensors') else 1_000_000
            try:
                with urlopen(f'https://huggingface.co/{source}/resolve/{rev}/{filename}',timeout=90) as response,tmp.open('wb') as stream:
                    while chunk:=response.read(1024*1024):
                        total+=len(chunk)
                        if total>limit: raise ValueError('File exceeds maximum size')
                        h.update(chunk);stream.write(chunk)
                if h.hexdigest()!=digest: raise ValueError('File integrity mismatch')
                tmp.replace(path)
            finally:
                tmp.unlink(missing_ok=True)
            print(source,filename,total,flush=True)

if __name__=='__main__': main()
