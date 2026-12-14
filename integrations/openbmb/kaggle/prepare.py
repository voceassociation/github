import argparse,json,pathlib,re,shutil
p=argparse.ArgumentParser()
p.add_argument("--owner",required=True)
p.add_argument("--output",required=True)
a=p.parse_args()
assert re.fullmatch(r"[a-zA-Z0-9_-]+",a.owner)
root=pathlib.Path(__file__).parent
for name in ("voxcpm","minicpm"):
    dest=pathlib.Path(a.output)/name
    dest.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(root/(name+".py"),dest/"pilot.py")
    meta={"id":a.owner+"/voce-"+name+"-research-pilot","title":"VOCE "+name+" research pilot","code_file":"pilot.py","language":"python","kernel_type":"script","is_private":True,"enable_gpu":True,"enable_internet":False,"dataset_sources":[a.owner+"/voce-openbmb-"+name+"-offline"],"competition_sources":[],"kernel_sources":[]}
    (dest/"kernel-metadata.json").write_text(json.dumps(meta,indent=2))
    print("Prepared private package:",name)
