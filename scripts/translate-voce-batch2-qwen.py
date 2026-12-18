#!/usr/bin/env python3
"""Draft-only FR -> EN/IT translation; local Qwen inference, no clinical release."""
import argparse, collections, hashlib, json, pathlib, re, time, urllib.request
BASE=pathlib.Path("docs/education/longevity-drafts/batch2")
MODEL="Qwen3-8B-Q4_K_M"
LABEL=re.compile(r"\[([^\[\]]+)\]|\(([^()]+)\)|\{([^{}]+)\}|\|([^|]+)\|")
NUM=re.compile(r"\d+(?:[.,]\d+)*")
URL=re.compile(r"https?://[^\s<>\])]+")
def prepare(text):
    """Keep every source line; translate Mermaid labels, not its syntax."""
    lines=text.split("\n")
    work=[]; mapping=[]
    for i,line in enumerate(lines):
        stripped=line.strip()
        if not stripped or stripped.startswith(("graph TD","graph LR","style ","classDef ","class ","```")): continue
        if "-->" in line:
            for m in LABEL.finditer(line):
                g=next(k for k in range(1,5) if m.group(k) is not None)
                work.append(m.group(g)); mapping.append((i,m.start(g),m.end(g),True))
        else:
            # Preserve indentation, heading/list syntax, and blockquote markers.
            p=re.match(r"^\s*(?:#{1,6}\s+|>\s+|[-*+]\s+)?",line).end()
            work.append(line[p:]); mapping.append((i,p,len(line),False))
    return lines,work,mapping

def verify(original, translated, label):
    if not isinstance(translated,str) or not translated.strip() or "\n" in translated or "\r" in translated: return False
    if collections.Counter(NUM.findall(original))!=collections.Counter(NUM.findall(translated)): return False
    if collections.Counter(URL.findall(original))!=collections.Counter(URL.findall(translated)): return False
    if len(original)>150 and not (0.55*len(original)<=len(translated)<=2.3*len(original)): return False
    if label and any(x in translated for x in "[]{}|"): return False
    if label and ("(" in translated or ")" in translated): return False
    return True

def infer(parts,lang):
    prompt=("Translate each French item faithfully into "+lang+
      " for a university-level public-health course. Do not add, omit, summarize, prescribe, or correct facts. Keep every digit, decimal separator, number, URL, DOI, citation, acronym, and response letter exactly as in the input. Preserve distinctions, uncertainty, disclaimers, Markdown inline formatting. Each item must be a single line; do not add line breaks. For diagram labels avoid new parentheses or brackets. Return only a JSON object with a translations array of strings, same order and exact count. Translate all ordinary prose, not only headings. No explanations.")
    data={"model":MODEL,"messages":[{"role":"system","content":prompt},{"role":"user","content":json.dumps(parts,ensure_ascii=False)}],"temperature":0.1,"max_tokens":2200,"response_format":{"type":"json_object"}}
    req=urllib.request.Request("http://127.0.0.1:8082/v1/chat/completions",data=json.dumps(data).encode(),headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req,timeout=240) as response: result=json.load(response)
    choice=result["choices"][0]
    if choice.get("finish_reason")=="length": raise ValueError("output truncated")
    raw=choice["message"]["content"].strip()
    if raw.startswith("```"): raw=raw.split("\n",1)[1].rsplit("```",1)[0]
    decoded=json.loads(raw)
    parsed=decoded if isinstance(decoded,list) else decoded["translations"]
    if not isinstance(parsed,list) or len(parsed)!=len(parts): raise ValueError("item count mismatch")
    return parsed

def reliable(indices,work,mapping,lang):
    parts=[work[i] for i in indices]
    for attempt in range(2):
        try:
            out=infer(parts,lang)
            if not all(verify(work[i],s,mapping[i][3]) for i,s in zip(indices,out)): raise ValueError("structure, number, or URL check failed")
            return out
        except Exception as exc:
            print(f"Retry {indices[0]}..{indices[-1]}: {type(exc).__name__}: {exc}",flush=True)
            if len(indices)>1: break
    if len(indices)==1: raise RuntimeError(f"Missing verified translation of item {indices[0]}")
    middle=len(indices)//2
    return reliable(indices[:middle],work,mapping,lang)+reliable(indices[middle:],work,mapping,lang)

def batches(work):
    batch=[]; size=0
    for i,s in enumerate(work):
        if batch and (size+len(s)>2800 or len(batch)>=12):
            yield batch; batch=[]; size=0
        batch.append(i); size+=len(s)
    if batch: yield batch

def assemble(lines,mapping,translated):
    changes=collections.defaultdict(list)
    for (i,start,end,_),value in zip(mapping,translated):
        changes[i].append((start,end,value))
    for i,repls in changes.items():
        for start,end,value in sorted(repls,reverse=True): lines[i]=lines[i][:start]+value+lines[i][end:]
    return "\n".join(lines)

def main():
    ap=argparse.ArgumentParser();ap.add_argument("course",choices=["pre-neuro","pre-immunite","pre-fonctionnel"]);ap.add_argument("language",choices=["en","it"]);ap.add_argument("--out",default="translation-drafts");a=ap.parse_args()
    source=BASE/(a.course+"-fr.editorial.md"); raw=source.read_bytes(); text=raw.decode("utf-8")
    lines,work,mapping=prepare(text); lang={"en":"English","it":"Italian"}[a.language]
    outdir=pathlib.Path(a.out);outdir.mkdir(parents=True,exist_ok=True)
    stem=f"{a.course}-{a.language}"; path=outdir/(stem+".editorial.md");journal=outdir/(stem+".progress.json")
    translated=[];start=time.monotonic()
    for batch in batches(work):
        translated.extend(reliable(batch,work,mapping,lang))
        journal.write_text(json.dumps({"status":"incomplete","source_sha256":hashlib.sha256(raw).hexdigest(),"completed_items":len(translated),"total_items":len(work),"translations":translated},ensure_ascii=False),encoding="utf-8")
        print(f"{stem}: {len(translated)}/{len(work)} segments",flush=True)
    output=assemble(lines,mapping,translated)
    if len(output.split("\n"))!=len(text.split("\n")) or len(output)<20000: raise RuntimeError("line or minimum draft-length check failed")
    path.write_text(output,encoding="utf-8")
    journal.write_text(json.dumps({"status":"draft_structure_checked","model":MODEL,"source_sha256":hashlib.sha256(raw).hexdigest(),"output_sha256":hashlib.sha256(output.encode()).hexdigest(),"source_characters":len(text),"output_characters":len(output),"segments":len(work),"elapsed_seconds":round(time.monotonic()-start),"limitations":"Structural checks only; language, terminology, scientific claims and ARGOS require separate review."},ensure_ascii=False,indent=2),encoding="utf-8")
if __name__=="__main__": main()
