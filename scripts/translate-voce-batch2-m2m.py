#!/usr/bin/env python3
"""Offline specialized MT draft, with structural audit and exact protected values."""
import argparse, collections, hashlib, importlib.util, json, os, pathlib, re, unicodedata
import torch
from transformers import M2M100ForConditionalGeneration, M2M100Tokenizer
spec=importlib.util.spec_from_file_location("structure", pathlib.Path(__file__).with_name("translate-voce-batch2-qwen.py"))
structure=importlib.util.module_from_spec(spec);spec.loader.exec_module(structure)
MODEL="facebook/m2m100_418M"
REVISION="e90186c7b91d549fb3222bb6a1b9e9a6be711e50"
LOCK=re.compile(r"https?://[^\s<>\])]+|\d+(?:[.,]\d+)*")
def values(s): return collections.Counter(LOCK.findall(s))
def safe_label(s): return s.translate(str.maketrans({"[":"（","]":"）","(":"（",")":"）","{":"（","}":"）","|":"/"}))
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("course",choices=["pre-neuro","pre-immunite","pre-fonctionnel"])
    ap.add_argument("language",choices=["en","it"])
    a=ap.parse_args()
    source=structure.BASE/(a.course+"-fr.editorial.md")
    raw=source.read_bytes(); text=raw.decode("utf-8")
    lines,units,mapping=structure.prepare(text)
    out=pathlib.Path("translation-drafts");out.mkdir(exist_ok=True)
    stem=f"{a.course}-{a.language}"
    report=out/(stem+".review.json")
    tok=M2M100Tokenizer.from_pretrained(MODEL,revision=REVISION,src_lang="fr")
    model=M2M100ForConditionalGeneration.from_pretrained(MODEL,revision=REVISION,trust_remote_code=False).eval()
    torch.set_num_threads(min(4,os.cpu_count() or 2))
    def translate(seq):
        result=[]
        for n in range(0,len(seq),8):
            group=seq[n:n+8]
            enc=tok(group,return_tensors="pt",padding=True,truncation=False)
            if enc.input_ids.shape[1]>900: raise RuntimeError("source segment exceeds model context")
            with torch.inference_mode():
                pred=model.generate(**enc,forced_bos_token_id=tok.get_lang_id(a.language),num_beams=2,max_new_tokens=min(900,max(64,enc.input_ids.shape[1]*3)))
            for ids in pred:
                if tok.eos_token_id not in ids.tolist()[1:]: raise RuntimeError("translation truncated")
            result.extend(tok.batch_decode(pred,skip_special_tokens=True))
        return result
    result=[];flags=[]
    for start in range(0,len(units),8):
        group=units[start:start+8]
        generated=translate(group)
        for off,(src,dst) in enumerate(zip(group,generated)):
            i=start+off
            dst=dst.strip()
            if not dst or values(src)!=values(dst):
                # Preserve each exact URL/number by splitting around them, never invent a quantity.
                pieces=[]; last=0
                for m in LOCK.finditer(src):
                    if m.start()>last: pieces.append((False,src[last:m.start()]))
                    pieces.append((True,m.group())); last=m.end()
                if last<len(src): pieces.append((False,src[last:]))
                prose=[v.strip() for fixed,v in pieces if not fixed and v.strip()]
                rendered=iter(translate(prose)) if prose else iter([])
                rebuilt=[]
                for fixed,p in pieces:
                    if fixed or not p.strip(): rebuilt.append(p)
                    else:
                        lead=p[:len(p)-len(p.lstrip())]
                        tail=p[len(p.rstrip()):]
                        rebuilt.append(lead+next(rendered).strip()+tail)
                dst="".join(rebuilt)
                flags.append({"item":i,"line":mapping[i][0]+1,"reason":"protected value repair; review grammar and values"})
            if mapping[i][3]: dst=safe_label(dst)
            if "\n" in dst or "\r" in dst or not dst.strip(): raise RuntimeError(f"empty or multiline item {i}")
            if values(src)!=values(dst):
                flags.append({"item":i,"line":mapping[i][0]+1,"reason":"number or URL mismatch; no publication"})
            if len(src)>150 and not .5*len(src)<=len(dst)<=2.5*len(src):
                flags.append({"item":i,"line":mapping[i][0]+1,"reason":"unusual length ratio"})
            if src==dst and len(src)>40 and not structure.URL.fullmatch(src.strip()):
                flags.append({"item":i,"line":mapping[i][0]+1,"reason":"unchanged segment; inspect language"})
            result.append(dst)
        report.write_text(json.dumps({"status":"incomplete","completed":len(result),"total":len(units),"flags":flags},ensure_ascii=False),encoding="utf-8")
        print(f"{stem}: {len(result)}/{len(units)}",flush=True)
    output=unicodedata.normalize("NFC",structure.assemble(lines,mapping,result))
    if len(output.split("\n"))!=len(text.split("\n")) or len(output)<20000 or len(result)!=len(units): raise RuntimeError("draft completeness check failed")
    path=out/(stem+".editorial.md")
    path.write_text(output,encoding="utf-8")
    report.write_text(json.dumps({"status":"machine_translation_draft_requires_bilingual_review","model":MODEL,"revision":REVISION,"source_sha256":hashlib.sha256(raw).hexdigest(),"output_sha256":hashlib.sha256(output.encode()).hexdigest(),"source_chars":len(text),"output_chars":len(output),"items":len(result),"flags":flags,"clinical_validation":False,"argos_pass":False,"published":False},ensure_ascii=False,indent=2),encoding="utf-8")
if __name__=="__main__": main()
