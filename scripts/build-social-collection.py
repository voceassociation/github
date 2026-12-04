#!/usr/bin/env python3
"""Generate the shared social collection from VOCE's approved philanthropy master.
Only the fixed public landing-page allowlist is touched; course content is unchanged.
"""
import argparse, html, io, json, re, os, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageChops
R=Path(__file__).resolve().parents[1]
manifest=json.loads((R/'data/social-collection.json').read_text())
out=R/'assets/social-collection'
out.mkdir(exist_ok=True,parents=True)
master=Image.open(R/'assets/philanthropy/voce-philanthropy.png').convert('RGB')
assert master.size==(1200,630)
# Preserve the exact same original mark pixels, not a recreation or font substitution.
logo_box=(55,50,400,174)
logo=master.crop(logo_box)
paper=master.getpixel((0,0))
forest=(18,62,51)
muted=(65,79,71)
line=(217,216,209)
def fetch_font(family):
    directory='https://api.github.com/repos/google/fonts/contents/ofl/'+family
    req=urllib.request.Request(directory,headers={'User-Agent':'VOCE-social-collection'})
    with urllib.request.urlopen(req,timeout=35) as f: files=json.load(f)
    candidates=[x for x in files if x['name'].endswith('.ttf') and 'italic' not in x['name'].lower()]
    if not candidates: raise RuntimeError('No font '+family)
    with urllib.request.urlopen(candidates[0]['download_url'],timeout=35) as f: return f.read()
def makefont(data,size,weight=400):
    f=ImageFont.truetype(io.BytesIO(data),size)
    try:
        axes=f.get_variation_axes()
        vals=[weight if 'weight' in a['name'].decode().lower() else a['default'] for a in axes]
        f.set_variation_by_axes(vals)
    except OSError: pass
    return f
def render(entry,serif,sans):
    im=Image.new('RGB',(1200,630),paper)
    im.paste(logo,logo_box[:2]); d=ImageDraw.Draw(im)
    section=makefont(sans,23)
    f=makefont(serif,67)
    lines=entry['headline'].split('\n')
    assert len(lines)<=2
    while max(d.textlength(t,font=f) for t in lines)>1050 and f.size>44: f=makefont(serif,f.size-1)
    for i,t in enumerate(lines):
        x,y=72,245+i*70
        assert d.textlength(t,font=f)<=1050
        d.text((x,y),t,font=f,fill=forest,anchor='lt')
    d.text((77,194),'VOCE ASSOCIATION / '+entry['section'].upper(),font=section,fill=muted,anchor='lt')
    sub=makefont(sans,25)
    while d.textlength(entry['sub'],font=sub)>1040 and sub.size>17: sub=makefont(sans,sub.size-1)
    assert d.textlength(entry['sub'],font=sub)<=1040
    d.text((77,444),entry['sub'],font=sub,fill=muted,anchor='lt')
    d.line((77,541,1124,541),fill=line,width=1)
    d.text((77,565),'voce.life',font=makefont(sans,20,500),fill=forest,anchor='lt')
    d.text((1124,565),{'en':'ENGLISH','fr':'FRANÇAIS','it':'ITALIANO'}[entry['lang']],font=makefont(sans,17),fill=muted,anchor='rt')
    assert ImageChops.difference(im.crop(logo_box),logo).getbbox() is None
    return im
def update_meta(s,entry):
    # Rebuild only social metadata and meta description, preserving canonical, hreflang,
    # robots, structural data, body, scripts, styles and unrelated metadata.
    vals={'og:site_name':'VOCE','og:title':entry['title'],'og:description':entry['description'],'og:image':'https://voce.life/assets/social-collection/'+entry['key']+'-v1.png','og:image:width':'1200','og:image:height':'630','og:image:type':'image/png','og:image:alt':'VOCE — '+entry['headline'].replace('\n',' '),'twitter:card':'summary_large_image','twitter:title':entry['title'],'twitter:description':entry['description'],'twitter:image':'https://voce.life/assets/social-collection/'+entry['key']+'-v1.png','twitter:image:alt':'VOCE — '+entry['headline'].replace('\n',' '),'og:locale':{'en':'en_GB','fr':'fr_FR','it':'it_IT'}[entry['lang']]}
    # Also remove old secure_url to avoid competing images.
    names=set(vals)|{'og:image:secure_url','description'}
    def keep(m):
        tag=m.group(0)
        a=re.search(r'\b(?:property|name)\s*=\s*["\']([^"\']+)["\']',tag,re.I)
        return '' if a and a.group(1) in names else tag
    before,after=s.split('</head>',1)
    before=re.sub(r'<meta\b[^>]*>',keep,before,flags=re.I)
    parts=['<meta name="description" content="'+html.escape(entry['description'],quote=True)+'">']
    for k,v in vals.items(): parts.append('<meta '+('property' if k.startswith('og:') else 'name')+'="'+k+'" content="'+html.escape(v,quote=True)+'">')
    # Keep document title aligned for the new Agents catalogue only; other SEO titles are untouched.
    if entry['path'].endswith('agents.html'):
        before=re.sub(r'<title>.*?</title>','<title>'+html.escape(entry['title'])+'</title>',before,count=1,flags=re.S)
        def ld(m):
            obj=json.loads(m.group(1))
            if obj.get('@type')=='CollectionPage':
                obj['name']=entry['title'];obj['description']=entry['description']
            return '<script type="application/ld+json">'+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'</script>'
        before=re.sub(r'<script type="application/ld\+json">(.*?)</script>',ld,before,flags=re.S)
    return before+'\n'+'\n'.join(parts)+'\n</head>'+after
def check():
    seen=set()
    for e in manifest:
        assert e['key'] not in seen
        seen.add(e['key'])
        png=out/(e['key']+'-v1.png'); im=Image.open(png).convert('RGB')
        assert im.size==(1200,630)
        assert ImageChops.difference(im.crop(logo_box),logo).getbbox() is None
        h=(R/e['path']).read_text()
        for k in ['og:image','og:title','og:description','twitter:image','og:image:width','og:image:height']:
            assert len(re.findall(r'<meta\s+(?:property|name)="'+re.escape(k)+r'"',h))==1,(e['path'],k)
        assert '/assets/social-collection/'+e['key']+'-v1.png' in h
        assert html.escape(e['title'],quote=True) in h
        assert len(e['description'])<=210
        assert re.search(r'<html\s+lang="'+e['lang']+r'"',h,re.I),e['path']
        print('PASS',e['path'],im.size,'identical master logo, localized copy, unique metadata')
    print('PASS:',len(seen),'standardized covers and pages')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args()
    if not args.check:
        serif,sans=fetch_font('cormorantgaramond'),fetch_font('inter')
        for e in manifest:
            im=render(e,serif,sans);im.save(out/(e['key']+'-v1.png'),optimize=True)
            path=R/e['path'];s=path.read_text();new=update_meta(s,e)
            assert s.split('</head>',1)[1]==new.split('</head>',1)[1],e['path']
            path.write_text(new)
    check()
