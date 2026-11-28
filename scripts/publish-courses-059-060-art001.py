"""Restore the verified 28 November historical-course batch to active catalogues."""
from pathlib import Path
from html.parser import HTMLParser
import hashlib
import html
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DATE = "2026-11-28"
COURSES = [
    {"id":"VOCE-AI-059","slug":"voce-ai-059","title":"La mobilité électrique se juge sur le service rendu","description":"Concevoir un protocole de disponibilité pour une flotte électrique en reliant mission, énergie, recharge, occupation, saison, infrastructure et continuité de service.","minutes":(260,330)},
    {"id":"VOCE-AI-060","slug":"voce-ai-060","title":"Le comité de décision reçoit un dossier contradictoire","description":"Assembler un dossier de décision contradictoire qui relie preuves, erreurs critiques, droits, coûts, capacité humaine, options et conditions d’arrêt.","minutes":(270,340)},
    {"id":"VOCE-ART-001","slug":"voce-art-001","title":"Attribuer une œuvre sans effacer l’incertitude","description":"Construire une attribution révisable en distinguant observation, provenance, matériau, style, hypothèses concurrentes et notice publique.","minutes":(250,320)},
]
VOID={'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}

class Counter(HTMLParser):
    def __init__(self): super().__init__(convert_charrefs=True); self.stack=[]; self.lesson=[]
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs); active=(self.stack[-1][1] if self.stack else False) or attrs.get('data-voce-count')=='lesson'
        if tag not in VOID:self.stack.append((tag,active))
    def handle_endtag(self,tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0]==tag:del self.stack[i:];break
    def handle_data(self,data):
        if self.stack and self.stack[-1][1]:self.lesson.append(data)
    def text(self):return re.sub(r'\s+',' ',' '.join(self.lesson)).strip()

def metrics(course):
    path=ROOT/'cours'/(course['slug']+'.html'); source=path.read_text(); parser=Counter();parser.feed(source);lesson=parser.text()
    if len(lesson)<20000:raise SystemExit(f"{course['id']} below historical minimum: {len(lesson)}")
    return source,lesson,len(lesson),hashlib.sha256(source.encode()).hexdigest()

def update_course_schema(course):
    path=ROOT/'cours'/(course['slug']+'.html');source=path.read_text()
    def replacement(match):
        data=json.loads(match.group(1));data['version']='0.5.0';data['dateModified']=DATE;data['timeRequired']=f"PT{course['minutes'][1]}M";data['creativeWorkStatus']='Published'
        return '<script type="application/ld+json">'+json.dumps(data,ensure_ascii=False).replace('</','<\\/')+'</script>'
    path.write_text(re.sub(r'<script type="application/ld\+json">(.*?)</script>',replacement,source,count=1,flags=re.S))

for course in COURSES:update_course_schema(course)
METRICS={course['id']:metrics(course) for course in COURSES}

registry_path=ROOT/'data/voce-vclf-public.json';registry=json.loads(registry_path.read_text());registry['version']='0.5.13';registry['revision_date']=DATE
by_id={entry['id']:entry for entry in registry['courses']}
for course in COURSES:
    source,lesson,characters,digest=METRICS[course['id']];entry=by_id[course['id']]
    entry.update({
        'version':'0.5.0','review_status':'PUBLIC_TEXT_HASH_AND_VOLUME_CHECKED / INDEPENDENT_REVIEW_NOT_PERFORMED',
        'publication_status':'PUBLIC_REWRITTEN_READER_VERIFIED','resource_type':'developed_written_course',
        'seo_description':course['description'],'available_languages':['fr'],'date_modified':DATE,
        'planned_learning_minutes':{'min':course['minutes'][0],'max':course['minutes'][1],'basis':'Estimation pédagogique ; sans pilote apprenant'},
        'language_revision_status':{'fr':'public_reader_text_verified_catalogue_restored_visual_check_pending'},
        'listed_in_active_catalogue':True,'minimum_pedagogical_characters':20000,
        'eligible_pedagogical_characters':characters,'content_hash':digest,
        'public_text_verification':{'date':DATE,'language':'fr','sha256':digest,'characters':characters},
    })
    entry['indexing_policy']['status_note']='Historical noindex,follow retained. Reader replaced and publicly verified; search-engine indexing is not claimed.'
    if not any(item.get('version')=='0.5.0' for item in entry.setdefault('history',[])):
        entry['history'].append({'version':'0.5.0','date':DATE,'change':f"Lecteur français développé rétabli au catalogue ; {characters} caractères pédagogiques. Relecture indépendante et pilote non réalisés."})
    if course['id'] not in registry['active_catalogue']['course_ids']:registry['active_catalogue']['course_ids'].append(course['id'])
registry_path.write_text(json.dumps(registry,ensure_ascii=False,indent=2)+'\n')

def card(course,language):
    actions={'fr':'Lire le cours →','en':'Read in French →','it':'Leggi in francese →'}
    duration=f"{course['minutes'][0]}–{course['minutes'][1]} min"
    return (f'<a class="course-card" href="/cours/{course["slug"]}" lang="fr"><span class="courses-eyebrow">{course["id"]} · FR</span>'
            f'<h3>{html.escape(course["title"])}</h3><p>{html.escape(course["description"])}</p>'
            f'<span class="course-card-bottom">{duration}<span>{actions[language]}</span></span></a>')

def update_catalog(path,language):
    source=path.read_text()
    for course in COURSES:
        if f'href="/cours/{course["slug"]}"' not in source:
            source=source.replace('</div><p class="courses-access">',card(course,language)+'</div><p class="courses-access">',1)
    source=re.sub(r'\d+ · (Cours disponibles en français|Courses available in French|Corsi disponibili in francese)',lambda m:'63 · '+m.group(1),source)
    def schema(match):
        data=json.loads(match.group(1));items=data['mainEntity']['itemListElement'];urls={x.get('url') for x in items}
        for course in COURSES:
            url='https://voce.life/cours/'+course['slug']
            if url not in urls:items.append({'@type':'ListItem','position':len(items)+1,'name':course['title'],'url':url})
        data['mainEntity']['numberOfItems']=len(items)
        return '<script type="application/ld+json">'+json.dumps(data,ensure_ascii=False).replace('</','<\\/')+'</script>'
    path.write_text(re.sub(r'<script type="application/ld\+json">(.*?)</script>',schema,source,count=1,flags=re.S))

update_catalog(ROOT/'cours.html','fr');update_catalog(ROOT/'en/cours.html','en');update_catalog(ROOT/'it/cours.html','it')

audit_path=ROOT/'docs/education/course-rewrite-audit.json';rows=json.loads(audit_path.read_text());audit_by_id={row['id']:row for row in rows}
for course in COURSES:
    source,lesson,characters,digest=METRICS[course['id']];audit_by_id[course['id']].update({
        'words_rendered':len(lesson.split()),'eligible_pedagogical_characters':characters,
        'minimum_pedagogical_characters':20000,'volume_status':'pass',
        'reference_review':'existing scope preserved; independent review pending','sha256':digest,
    })
audit_path.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')

print(json.dumps({course['id']:METRICS[course['id']][2] for course in COURSES},ensure_ascii=False))
