#!/usr/bin/env python3
"""Build a citation-only index from public, canonical VOCE resources."""
import json,re,unicodedata
from pathlib import Path
from urllib.parse import urlparse
R=Path(__file__).resolve().parents[1]
def load(path): return json.loads((R/path).read_text(encoding="utf-8"))
def clean(s): return " ".join(str(s or "").split())
def norm(s):
    return re.sub(r"[^a-z0-9]+"," ", "".join(c for c in unicodedata.normalize("NFD",s.lower()) if unicodedata.category(c)!="Mn")).strip()
corpus=load("data/corpus.json")
assert corpus["public_access"] is True and corpus["owner"]=="VOCE Association"
routes={r["id"]:r["path"] for r in load("data/article-routes.json")["items"] if not r.get("redirect_to") and re.fullmatch(r"/archive/\d{4}/\d{2}/\d{2}/[A-Za-z0-9%_-]+",r.get("path",""))}
records=[]
for item in corpus["items"]:
    path=routes.get(item["id"])
    if not path or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9:_-]{0,159}",item["id"]): continue
    title=clean(item.get("title"))[:300]
    if not title: continue
    body=clean(item.get("text"))
    # Citation excerpt only: do not copy the full article into the MCP index.
    excerpt=body[:280].rsplit(" ",1)[0]+"…" if len(body)>280 else body[:280]
    if not excerpt: continue
    keywords=norm(title+" "+path.split("/")[-1]+" "+excerpt)[:1000]
    records.append(dict(id=item["id"],title=title,url="https://voce.life"+path,text=excerpt,lang=item.get("language","und"),date=str(item.get("date_published",""))[:10],kind="archive-citation",keywords=keywords))
for x in load("data/mcp-topics.json"):
    assert re.fullmatch(r"topic:[a-z0-9-]+",x["id"])
    parsed=urlparse(x["url"])
    assert parsed.scheme=="https" and parsed.netloc=="voce.life" and not parsed.query and not parsed.path.startswith("/art/")
    assert len(x["text"])<=1500 and len(x["title"])<=360
    # Ensure localized canonical destination exists as a public HTML page.
    assert (R/(parsed.path.lstrip("/")+".html")).is_file(),x["url"]
    if parsed.fragment: assert ('id="'+parsed.fragment+'"') in (R/(parsed.path.lstrip("/")+".html")).read_text(encoding="utf-8"),x["url"]
    records.append(dict(id=x["id"],title=x["title"],url=x["url"],text=x["text"],lang=x.get("lang","en"),date=x.get("date",""),kind="topic-overview",keywords=norm(x["title"]+" "+x["keywords"]+" "+x["text"])[:2200]))
assert len({x["id"] for x in records})==len(records)
assert len(records)>=len(corpus["items"])*.8
out={"schema":1,"corpus_generated_at":corpus.get("generated_at"),"records":records}
path=R/"data/mcp-public-index.json"
path.write_text(json.dumps(out,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
print("VOCE citation index:",len(records),"records,",path.stat().st_size,"bytes; public canonical routes and bounded excerpts only")
