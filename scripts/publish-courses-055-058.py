"""Publish the verified VOCE-AI-055..058 readers in the active catalogues."""
from pathlib import Path
from html.parser import HTMLParser
import hashlib
import html
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DATE = "2026-11-27"

COURSES = [
    {
        "id": "VOCE-AI-055", "slug": "voce-ai-055",
        "title": "Un robot réussi en laboratoire peut échouer au poste",
        "description": "Définir un domaine d’essai robotique, ses limites, ses scénarios adverses et ses preuves de réception sans confondre démonstration et aptitude au poste.",
        "minutes": (260, 260),
    },
    {
        "id": "VOCE-AI-056", "slug": "voce-ai-056",
        "title": "La simulation laisse des inconnues au réel",
        "description": "Documenter le transfert simulation-terrain : portée du modèle, latence, calibration, contact, capteurs, écarts et décision de réception.",
        "minutes": (230, 230),
    },
    {
        "id": "VOCE-AI-057", "slug": "voce-ai-057",
        "title": "Les données de téléopération portent des choix humains",
        "description": "Auditer un corpus de gestes : provenance, assistance, couverture, partitions, reprises, droits et limites de transfert.",
        "minutes": (240, 240),
    },
    {
        "id": "VOCE-AI-058", "slug": "voce-ai-058",
        "title": "Une gigafactory vend des cellules conformes",
        "description": "Relier capacité, rendement, reprises, goulot et coût industriel à partir d’un bilan de flux, de cas corrigés et d’un exercice de transfert.",
        "minutes": (260, 320),
    },
]

VOID = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}

class LessonCounter(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack=[]; self.lesson=[]
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        inherited=self.stack[-1][1] if self.stack else False
        lesson=inherited or attrs.get('data-voce-count')=='lesson'
        if tag not in VOID:self.stack.append((tag,lesson))
    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0]==tag:
                del self.stack[i:];break
    def handle_data(self, data):
        if self.stack and self.stack[-1][1]:self.lesson.append(data)
    def text(self):
        return re.sub(r'\s+',' ',' '.join(self.lesson)).strip()

def page_metrics(course):
    path=ROOT/'cours'/(course['slug']+'.html')
    source=path.read_text()
    counter=LessonCounter();counter.feed(source)
    lesson=counter.text()
    if len(lesson)<20000:
        raise SystemExit(f"{course['id']} below legacy minimum: {len(lesson)}")
    return path,source,lesson,len(lesson),hashlib.sha256(source.encode()).hexdigest()

def update_ai058_schema():
    path=ROOT/'cours/voce-ai-058.html';source=path.read_text()
    def repl(match):
        data=json.loads(match.group(1))
        data['version']='0.5.0';data['dateModified']=DATE
        data['timeRequired']='PT320M'
        return '<script type="application/ld+json">'+json.dumps(data,ensure_ascii=False).replace('</','<\\/')+'</script>'
    source=re.sub(r'<script type="application/ld\+json">(.*?)</script>',repl,source,count=1,flags=re.S)
    path.write_text(source)

def update_registry(metrics):
    path=ROOT/'data/voce-vclf-public.json';registry=json.loads(path.read_text())
    registry['version']='0.5.12';registry['revision_date']=DATE
    by_id={c['id']:c for c in registry['courses']}
    for course in COURSES:
        entry=by_id[course['id']]
        _,_,_,characters,digest=metrics[course['id']]
        entry.update({
            'version':'0.5.0',
            'review_status':'PUBLIC_TEXT_HASH_AND_VOLUME_CHECKED / INDEPENDENT_REVIEW_NOT_PERFORMED',
            'publication_status':'PUBLIC_REWRITTEN_READER_VERIFIED',
            'resource_type':'developed_written_course',
            'seo_description':course['description'],
            'available_languages':['fr'],
            'date_modified':DATE,
            'planned_learning_minutes':{'min':course['minutes'][0],'max':course['minutes'][1],'basis':'Estimation pédagogique ; sans pilote apprenant'},
            'language_revision_status':{'fr':'public_reader_text_verified_catalogue_restored_visual_check_pending'},
            'listed_in_active_catalogue':True,
            'minimum_pedagogical_characters':20000,
            'eligible_pedagogical_characters':characters,
            'content_hash':digest,
            'public_text_verification':{'date':DATE,'language':'fr','sha256':digest,'characters':characters},
        })
        entry['indexing_policy']['status_note']='Historical noindex,follow retained. Reader replaced and publicly verified; search-engine indexing is not claimed.'
        history=entry.setdefault('history',[])
        if not any(h.get('version')=='0.5.0' for h in history):
            history.append({'version':'0.5.0','date':DATE,'change':f"Lecteur français développé rétabli au catalogue ; {characters:,} caractères pédagogiques. Relecture indépendante et pilote non réalisés.".replace(',',' ')})
        if course['id'] not in registry['active_catalogue']['course_ids']:
            registry['active_catalogue']['course_ids'].append(course['id'])
    path.write_text(json.dumps(registry,ensure_ascii=False,indent=2)+'\n')

def card(course,language):
    actions={'fr':'Lire le cours →','en':'Read in French →','it':'Leggi in francese →'}
    durations=f"{course['minutes'][0]} min" if course['minutes'][0]==course['minutes'][1] else f"{course['minutes'][0]}–{course['minutes'][1]} min"
    return (f'<a class="course-card" href="/cours/{course["slug"]}" lang="fr">'
            f'<span class="courses-eyebrow">{course["id"]} · FR</span><h3>{html.escape(course["title"])}</h3>'
            f'<p>{html.escape(course["description"])}</p><span class="course-card-bottom">{durations}'
            f'<span>{actions[language]}</span></span></a>')

def update_catalog(path,language):
    source=path.read_text()
    for course in COURSES:
        if f'href="/cours/{course["slug"]}"' not in source:
            marker='</div><p class="courses-access">'
            source=source.replace(marker,card(course,language)+marker,1)
    source=re.sub(r'\d+ · (Cours disponibles en français|Courses available in French|Corsi disponibili in francese)',
                  lambda m:'60 · '+m.group(1),source)
    def schema(match):
        data=json.loads(match.group(1))
        itemlist=data.get('mainEntity')
        if isinstance(itemlist,dict) and itemlist.get('@type')=='ItemList':
            items=itemlist.setdefault('itemListElement',[])
            urls={item.get('url') for item in items}
            for course in COURSES:
                url='https://voce.life/cours/'+course['slug']
                if url not in urls:
                    items.append({'@type':'ListItem','position':len(items)+1,'name':course['title'],'url':url})
            itemlist['numberOfItems']=len(items)
        return '<script type="application/ld+json">'+json.dumps(data,ensure_ascii=False).replace('</','<\\/')+'</script>'
    source=re.sub(r'<script type="application/ld\+json">(.*?)</script>',schema,source,count=1,flags=re.S)
    path.write_text(source)

def update_audit(metrics):
    path=ROOT/'docs/education/course-rewrite-audit.json';rows=json.loads(path.read_text());by_id={r['id']:r for r in rows}
    for course in COURSES:
        _,_,lesson,characters,digest=metrics[course['id']]
        row=by_id[course['id']]
        row.update({'words_rendered':len(lesson.split()),'eligible_pedagogical_characters':characters,
                    'minimum_pedagogical_characters':20000,'volume_status':'pass',
                    'reference_review':'existing scope preserved; independent review pending','sha256':digest})
    path.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')

def update_sitemap():
    path=ROOT/'sitemap.xml';source=path.read_text()
    for course in COURSES:
        url='https://voce.life/cours/'+course['slug']
        source=re.sub(r'(<loc>'+re.escape(url)+r'</loc>\s*<lastmod>)[^<]+',r'\g<1>'+DATE,source)
    path.write_text(source)

update_ai058_schema()
metrics={course['id']:page_metrics(course) for course in COURSES}
update_registry(metrics)
update_catalog(ROOT/'cours.html','fr')
update_catalog(ROOT/'en/cours.html','en')
update_catalog(ROOT/'it/cours.html','it')
update_audit(metrics)
update_sitemap()
for course in COURSES:
    print(course['id'],metrics[course['id']][3])
