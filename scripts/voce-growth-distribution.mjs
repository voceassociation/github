// VOCE Growth Intelligence Engine — independent, read-only acquisition service.
// Copyright VOCE Association. See LICENSE.md.
export const VERSION = '0.1.0';
const BASE = 'https://voce-growth.voceassociation.workers.dev';
const LINKEDIN = 'https://www.linkedin.com/in/voce-association-0030763b6/';
const REPO = 'https://github.com/voceassociation/github';
const RIGHTS = REPO + '/blob/main/LICENSE.md';
const SOURCE = REPO + '/blob/main/scripts/voce-growth-distribution.mjs';
const L = ['en', 'fr', 'it'];
const entries = [
  ['mcp', '/mcp-connect', '/fr/mcp-connect', '/it/mcp-connect',
    ['MCP integration', 'Intégration MCP', 'Integrazione MCP'],
    ['Connect a compatible AI client to the public research catalogue with read-only search and citations.',
     'Connecter un client IA compatible au catalogue de recherche public, avec recherche et citations en lecture seule.',
     'Collegare un client IA compatibile al catalogo pubblico di ricerca, con ricerca e citazioni in sola lettura.'],
    'mcp model context protocol api client connect connecter collegare interop interoperability interoperabilite interoperabilita integration tool tools agent agents'],
  ['intelligence', '/intelligence', '/fr/intelligence', '/it/intelligence',
    ['Model-independent intelligence', 'Intelligence indépendante des modèles', 'Intelligenza indipendente dai modelli'],
    ['Find canonical research and compare analyses across AI engines.',
     'Retrouver les sources de recherche et comparer les analyses entre moteurs IA.',
     'Trovare fonti di ricerca e confrontare analisi tra motori IA.'],
    'intelligence llm rag search retrieval recherche ricerca qwen deepseek mistral claude chatgpt benchmark citations'],
  ['quantum', '/quantum', '/fr/quantique', '/it/quantistica',
    ['Hybrid computing research', 'Recherche en calcul hybride', 'Ricerca sul calcolo ibrido'],
    ['Explore methods and evidence for CPU, GPU and QPU comparisons; inspect classical baselines and research results.',
     'Explorer les méthodes et preuves des comparaisons CPU, GPU et QPU, les références classiques et les résultats de recherche.',
     'Esplorare metodi e prove dei confronti CPU, GPU e QPU, riferimenti classici e risultati di ricerca.'],
    'quantum quantique quantistico quantistica computing calcul calcolo sdk cpu gpu qpu qiskit circuit optimization optimisation ottimizzazione biomedical'],
  ['agent-infrastructure', '/agent-infrastructure', '/fr/agent-infrastructure', '/it/agent-infrastructure',
    ['Agent infrastructure', 'Infrastructure des agents', 'Infrastruttura agentica'],
    ['Define agent permissions, identities and deployment responsibilities using the public reference architecture.',
     'Définir les permissions, identités et responsabilités de déploiement des agents avec le référentiel public.',
     'Definire permessi, identità e responsabilità di distribuzione degli agenti con l’architettura di riferimento pubblica.'],
    'agent infrastructure agents architecture permissions identity identite identita autonomy autonomie autonomia deployment orchestration'],
  ['argos', '/argos', '/fr/argos', '/it/argos',
    ['AI assurance and governance', 'Assurance et gouvernance IA', 'Garanzia e governance IA'],
    ['Review evidence when agent tools, models, suppliers or permissions change.',
     'Réexaminer les preuves lorsque les outils, modèles, fournisseurs ou permissions des agents changent.',
     'Riesaminare le prove quando cambiano strumenti, modelli, fornitori o permessi degli agenti.'],
    'argos assurance audit governance gouvernance controllo evaluation risk risque rischio security securite sicurezza compliance'],
  ['academy', '/archive', '/archive', '/archive',
    ['Academy and research archive', 'Academy et archives de recherche', 'Academy e archivio di ricerca'],
    ['Explore publications, sources and educational pathways in the public archive.',
     'Explorer les publications, les sources et les parcours pédagogiques des archives publiques.',
     'Esplorare pubblicazioni, fonti e percorsi didattici nell’archivio pubblico.'],
    'academy archive research recherche ricerca education enseignement formazione courses cours neurosciences neuroscience publications health sante salute']
];
const normalize = v => String(v).normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').normalize('NFC');
const tokens = s => [...new Set(normalize(s).match(/[\p{L}\p{N}]+/gu) || [])].filter(s => s.length>1);
const terms = [
  ['mcp','interop','interoperability','interoperabilite','interoperabilita','protocol','protocole','协议','互操作','프로토콜','相互運用'],
  ['quantum','quantique','quantistico','quantistica','qpu','量子','양자','量子計算'],
  ['governance','gouvernance','audit','assurance','治理','監査','감사'],
  ['agent','agents','agentic','agentica','agentique','智能体','エージェント','에이전트'],
  ['research','recherche','ricerca','science','研究','연구'],
  ['education','formation','formazione','courses','cours','教育','교육'],
  ['intelligence','llm','rag','retrieval','model','modele','modello','模型','モデル','모델']
];
const locale = s => L.includes(s) ? s : 'en';
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const publicUrl = (path) => 'https://voce.life'+path;
const share = url => 'https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(url);
const localized = (entry, lang) => {
  const i=L.indexOf(locale(lang)); const [id, ...rest]=entry;
  return {id,title:rest[3][i],description:rest[4][i],url:publicUrl(rest[i]),locale:locale(lang),linkedin:LINKEDIN,share_url:share(publicUrl(rest[i])),source:SOURCE};
};
export function discover(query='',lang='en') {
  const queryTokens=tokens(String(query).slice(0,160));
  const expanded=new Set(queryTokens);
  for(const cluster of terms) if(cluster.some(t=>queryTokens.includes(t))) for(const t of cluster) expanded.add(t);
  const ranked=entries.map(e=>{
    const record=localized(e,lang);
    const keywords=new Set(tokens(e[6]+' '+e[4].join(' ')));
    const titles=new Set(tokens(record.title));
    const matches=queryTokens.filter(t=>keywords.has(t)||titles.has(t));
    const concepts=terms.filter(c=>c.some(t=>queryTokens.includes(t))&&c.some(t=>keywords.has(t)));
    const score=matches.reduce((n,t)=>n+(titles.has(t)?4:3),0)+concepts.length*2+([...expanded].filter(t=>keywords.has(t)).length)*0.1;
    return {record,score,matched_terms:matches,concepts:concepts.map(c=>c[0])};
  }).filter(x=>!queryTokens.length||x.score>0).sort((a,b)=>b.score-a.score||a.record.id.localeCompare(b.record.id));
  return ranked.map(x=>({...x.record,match:{score:Math.round(x.score*10)/10,terms:x.matched_terms,concepts:x.concepts}}));
}
// Prepare approved distribution assets, with strict canonical URL validation.
export function build(items) {
  const seen=new Set();
  return items.flatMap(x=>{
    if(x?.approved!==true||!L.includes(x.locale)||typeof x.title!=='string'||typeof x.summary!=='string'||!x.title.trim()||!x.summary.trim())return [];
    let u;try{u=new URL(x.source)}catch{return []}
    if(u.origin!=='https://voce.life'||u.username||u.password||u.search||u.hash||!entries.some(e=>e.slice(1,4).some(p=>publicUrl(p)===u.href)))return [];
    const key=u.href+'|'+x.locale;if(seen.has(key))return [];seen.add(key);
    return [{source:u.href,locale:x.locale,title:x.title,summary:x.summary,linkedin:LINKEDIN,share_url:share(u.href),status:'ready_for_authorized_distribution',html:'<article lang="'+esc(x.locale)+'"><h2><a href="'+esc(u.href)+'">'+esc(x.title)+'</a></h2><p>'+esc(x.summary)+'</p><a href="'+LINKEDIN+'">VOCE on LinkedIn</a></article>'}];
  });
}
// Curated concept edges provide distinct next steps rather than repeating the search result.
const nextSteps = {
  mcp:['intelligence','agent-infrastructure'], intelligence:['mcp','academy'],
  quantum:['academy','intelligence'], 'agent-infrastructure':['mcp','argos'],
  argos:['agent-infrastructure','intelligence'], academy:['intelligence','quantum']
};
export function route(query, lang='en'){
  if(!tokens(query).length)return [];
  const first=discover(query,lang)[0];
  if(!first)return [];
  return [first,...nextSteps[first.id].map(id=>localized(entries.find(e=>e[0]===id),lang))];
}
const strings={
 en:['Discover VOCE','Find a resource for your work','Search by topic: MCP, quantum, agent governance…','Explore','Follow VOCE on LinkedIn','Read the original','Share on LinkedIn','No matching resources. Try MCP, research or quantum.','Public technical and educational resources. No signup required.'],
 fr:['Découvrir VOCE','Trouver une ressource adaptée à votre activité','Rechercher : MCP, quantique, gouvernance…','Explorer','Suivre VOCE sur LinkedIn','Lire la source','Partager sur LinkedIn','Aucune ressource correspondante. Essayez MCP, recherche ou quantique.','Ressources techniques et pédagogiques publiques. Sans inscription.'],
 it:['Scoprire VOCE','Trovare una risorsa per la propria attività','Cercare: MCP, quantistica, governance…','Esplorare','Seguire VOCE su LinkedIn','Leggere la fonte','Condividere su LinkedIn','Nessuna risorsa corrispondente. Provare MCP, ricerca o quantistica.','Risorse tecniche e didattiche pubbliche. Senza registrazione.']
};
function html(lang,query,widget=false){
 const s=strings[lang], records=discover(query,lang);
 const cards=records.map(r=>'<article><h2>'+esc(r.title)+'</h2><p>'+esc(r.description)+'</p><p class="links"><a href="'+esc(r.url)+'" target="_blank" rel="noopener">'+s[5]+'</a><a href="'+esc(r.share_url)+'" target="_blank" rel="noopener noreferrer">'+s[6]+'</a></p></article>').join('');
 const canonical=BASE+'/'+(lang==='en'?'':lang);
 return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+s[0]+' — VOCE</title><meta name="description" content="'+s[8]+'"><link rel="canonical" href="'+canonical+'">'+L.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+BASE+'/'+(l==='en'?'':l)+'">').join('')+(query||widget?'<meta name="robots" content="noindex,follow">':'')+'<meta property="og:title" content="'+s[0]+' — VOCE"><meta property="og:description" content="'+s[8]+'"><meta property="og:url" content="'+canonical+'"><meta property="og:image" content="https://voce.life/voce-og.jpg"><link rel="alternate" type="application/atom+xml" href="/feed.xml"><style>body{margin:0;background:#efeae0;color:#054b36;font:16px/1.5 system-ui,sans-serif}main{max-width:960px;margin:auto;padding:24px}header{display:flex;justify-content:space-between;align-items:center;gap:20px}header img{width:110px;max-height:48px}nav a,a{color:#054b36}nav a{margin-left:12px}h1,h2{font-family:Georgia,serif;font-weight:500}h1{font-size:clamp(30px,5vw,52px);line-height:1.1;margin:42px 0 12px}h2{margin:0 0 8px;font-size:26px}form{display:flex;gap:8px;margin:22px 0}input,button,.primary{font:inherit;border:1px solid #054b36;border-radius:4px;padding:12px}input{flex:1;min-width:0;background:white}button,.primary{background:#054b36;color:#fff;text-decoration:none;display:inline-block}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px;margin:24px 0}article{background:#fffdf8;border:1px solid #b4c5b9;padding:20px;border-radius:8px}article p{margin:0 0 12px}.links{display:flex;gap:14px;flex-wrap:wrap;font-size:14px}footer{border-top:1px solid #b4c5b9;margin-top:24px;padding:16px 0;font-size:14px}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #a66d22;outline-offset:3px}</style></head><body><main><header><a href="'+BASE+'/" aria-label="VOCE"><img src="https://voce.life/voce-wordmark.svg" alt="VOCE"></a><nav aria-label="Languages">'+L.map(l=>'<a href="/'+(l==='en'?'':l)+'" lang="'+l+'">'+l.toUpperCase()+'</a>').join('')+'</nav></header><h1>'+s[1]+'</h1><p>'+s[8]+'</p><form action="/'+(lang==='en'?'':lang)+'" method="get"><input name="q" maxlength="160" aria-label="'+esc(s[2])+'" placeholder="'+esc(s[2])+'"><button>'+s[3]+'</button></form><a class="primary" href="'+LINKEDIN+'" target="_blank" rel="noopener">'+s[4]+'</a><section>'+(cards||'<p>'+s[7]+'</p>')+'</section><footer><a href="https://voce.life">voce.life</a> · <a href="/openapi.json">API</a> · <a href="/feed.xml">Feed</a> · <a href="'+RIGHTS+'">Rights</a> · <a href="'+SOURCE+'">Source</a> · v'+VERSION+'</footer></main></body></html>';
}
function response(body,type,status=200,head=false,extra={}){
 return new Response(head?null:body,{status,headers:{'content-type':type,'x-content-type-options':'nosniff','referrer-policy':'no-referrer','cache-control':status===200?'public, max-age=300':'no-store','content-security-policy':"default-src 'none'; img-src https://voce.life; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'",...extra}});
}
function api(data,status=200,head=false){return response(JSON.stringify(data),'application/json; charset=utf-8',status,head,{'access-control-allow-origin':'*','cache-control':'no-store'});}
export default {fetch(request){
 const url=new URL(request.url),path=url.pathname,head=request.method==='HEAD';
 if(!['GET','HEAD'].includes(request.method))return response('Method not allowed','text/plain',405,head,{allow:'GET, HEAD'});
 if(url.search.length>800)return api({error:'query_too_long'},400,head);
 const q=url.searchParams.get('q')||'', lang=locale(['/', '/en', '/fr', '/it'].includes(path)?path.slice(1):url.searchParams.get('lang'));
 if(q.length>160)return api({error:'query_too_long'},400,head);
 if(path==='/en')return response(null,'text/plain',308,head,{location:BASE+'/'+(q?'?q='+encodeURIComponent(q):'')});
 if(path==='/'||path==='/fr'||path==='/it')return response(html(lang,q),'text/html; charset=utf-8',200,head,q?{'cache-control':'no-store','x-robots-tag':'noindex, follow'}:{});
 if(path==='/widget')return response(html(lang,q,true),'text/html; charset=utf-8',200,head,{'x-robots-tag':'noindex, follow','content-security-policy':"default-src 'none'; img-src https://voce.life; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors https:"});
 if(path==='/v1/discover')return api({version:VERSION,locale:lang,resources:discover(q,lang),linkedin:LINKEDIN,source:SOURCE,rights:RIGHTS},200,head);
 if(path==='/v1/route')return api({version:VERSION,locale:lang,path:route(q,lang),linkedin:LINKEDIN},200,head);
 if(path==='/v1/share-kit'){const r=discover('',lang).find(x=>x.id===url.searchParams.get('id'));return r?api({resource:r,markdown:'['+r.title+']('+r.url+') — '+r.description+'\n\n[VOCE on LinkedIn]('+LINKEDIN+')',embed_url:BASE+'/widget?lang='+lang+'&q='+encodeURIComponent(r.id)},200,head):api({error:'unknown_resource'},404,head);}
 if(path==='/health')return api({service:'voce-growth',version:VERSION,ok:true,mode:'public-resource-distribution',monitoring:false},200,head);
 if(path==='/robots.txt')return response('User-agent: *\nAllow: /\nDisallow: /widget\nDisallow: /?q=\nSitemap: '+BASE+'/sitemap.xml\n','text/plain; charset=utf-8',200,head);
 if(path==='/sitemap.xml')return response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['','fr','it'].map(l=>'<url><loc>'+BASE+'/'+l+'</loc></url>').join('')+'</urlset>','application/xml',200,head);
 if(path==='/feed.xml')return response('<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><id>'+BASE+'/feed.xml</id><title>VOCE Resource Discovery</title><updated>2026-12-31T00:00:00Z</updated><link href="'+BASE+'/feed.xml" rel="self"/><author><name>VOCE Association</name></author>'+discover('',lang).map(r=>'<entry><id>'+esc(r.url)+'</id><title>'+esc(r.title)+'</title><updated>2026-12-31T00:00:00Z</updated><link href="'+esc(r.url)+'"/><summary>'+esc(r.description)+' · '+LINKEDIN+'</summary></entry>').join('')+'</feed>','application/atom+xml; charset=utf-8',200,head);
 if(path==='/openapi.json')return api({openapi:'3.1.0',info:{title:'VOCE Growth Discovery API',version:VERSION,description:'Public curated resource discovery. No account, tracking, or automatic posting.'},servers:[{url:BASE}],paths:{
 '/v1/discover':{get:{operationId:'discoverVoceResources',parameters:[{name:'q',in:'query',schema:{type:'string',maxLength:160}},{name:'lang',in:'query',schema:{type:'string',enum:L}}],responses:{'200':{description:'Ranked canonical resources'},'400':{description:'Invalid query'}}}},
 '/v1/route':{get:{operationId:'routeVoceIntent',parameters:[{name:'q',in:'query',required:true,schema:{type:'string',maxLength:160}},{name:'lang',in:'query',schema:{type:'string',enum:L}}],responses:{'200':{description:'Curated sequence of complementary resources'},'400':{description:'Invalid query'}}}},
 '/v1/share-kit':{get:{operationId:'getShareKit',parameters:[{name:'id',in:'query',required:true,schema:{type:'string',enum:entries.map(e=>e[0])}},{name:'lang',in:'query',schema:{type:'string',enum:L}}],responses:{'200':{description:'User-directed sharing materials'},'404':{description:'Unknown resource'}}}}
 }},200,head);
 return api({error:'not_found'},404,head);
}};
