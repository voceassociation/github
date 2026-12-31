"""Validate scoped Frontier public discovery files offline."""
from html.parser import HTMLParser
import json
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
ORIGIN="https://voce.life/"
NS={"s":"http://www.sitemaps.org/schemas/sitemap/0.9","x":"http://www.w3.org/1999/xhtml"}

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical=[];self.alt={};self.lang=None;self.ld=[];self.in_json=False;self.links=[];self.h1=0
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="html": self.lang=a.get("lang")
        if tag=="h1": self.h1+=1
        if tag=="link" and a.get("rel")=="canonical": self.canonical.append(a["href"])
        if tag=="link" and a.get("rel")=="alternate": self.alt[a["hreflang"]]=a["href"]
        if tag=="script" and a.get("type")=="application/ld+json": self.in_json=True
        if tag=="a": self.links.append(a.get("href",""))
    def handle_data(self,data):
        if self.in_json: self.ld.append(json.loads(data))
    def handle_endtag(self,tag):
        if tag=="script": self.in_json=False

def verify():
    entries=ET.parse(ROOT/"sitemap-frontier.xml").findall("s:url",NS)
    urls=[e.find("s:loc",NS).text for e in entries]
    assert len(urls)==len(set(urls))==20
    hubs={u for u in urls if u.endswith("/frontier-intelligence")}
    assert len(hubs)==11
    sectors=set(urls)-hubs
    assert len(sectors)==9
    for node,url in zip(entries,urls):
        assert url.startswith(ORIGIN)
        name=url.removeprefix(ORIGIN)
        p=Page();p.feed((ROOT/(name+".html")).read_text(encoding="utf-8"));p.close()
        assert p.canonical==[url] and p.h1==1
        assert p.ld[0]["url"]==url and p.ld[0]["inLanguage"]==p.lang
        if url in hubs:
            assert len(p.alt)==12 and p.alt[p.lang]==url
            assert set(p.alt.values())==hubs
            assert p.alt["x-default"]==ORIGIN+"frontier-intelligence"
            xml_alt={a.attrib["hreflang"]:a.attrib["href"] for a in node.findall("x:link",NS)}
            assert xml_alt==p.alt
            assert {ORIGIN+l.lstrip("/") for l in p.links if l.startswith("/frontier-intelligence/") and not l.endswith(".txt")}==sectors
            assert "/sitemap-frontier.xml" in p.links
        else:
            assert "/frontier-intelligence" in p.links
    assert "/frontier-intelligence" in (ROOT/"predictive-intelligence/index.html").read_text()
    assert ORIGIN+"sitemap-frontier.xml" in (ROOT/"frontier-intelligence/llms.txt").read_text()
    print("PASS: 20 canonical pages, 11 reciprocal language hubs, nine sector pages, sitemap, JSON-LD and navigation")

if __name__=="__main__": verify()
