// VOCE Growth Intelligence Engine — independent, read-only acquisition service.
// Copyright VOCE Association. See LICENSE.md.
export const VERSION = '0.2.0';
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
const entryIndex=entries.map(e=>({entry:e,keywords:new Set(tokens(e[6]+' '+e[4].join(' '))),titles: L.map(l=>new Set(tokens(localized(e,l).title)))}));
export function discover(query='',lang='en') {
  const queryTokens=tokens(String(query).slice(0,160));
  const expanded=new Set(queryTokens);
  for(const cluster of terms) if(cluster.some(t=>queryTokens.includes(t))) for(const t of cluster) expanded.add(t);
  const ranked=entryIndex.map(({entry:e,keywords,titles:titleIndex})=>{
    const record=localized(e,lang);
    const titles=titleIndex[L.indexOf(locale(lang))];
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
// Four evidence-backed acquisition lanes, independent of the operational services.
// These are discovery and evaluation resources, not claims of deployed integrations.
const EVIDENCE='https://github.com/voceassociation/github/blob/308c965587e3c1f1b828c785bc5eee3d195bde05/';
const lanes=[
 {id:'mcp',aliases:['mcp','model context protocol','connecter un client','client ia','research citations','citation research','citations recherche','citation de recherche','ricerca fonti','模型上下文协议','模型上下文','研究引用','モデルコンテキスト','모델 컨텍스트','بروتوكول سياق النموذج','प्रोटोकॉल संदर्भ'],entry:'https://voce.life/mcp-connect',source:EVIDENCE+'server.json',evidence:EVIDENCE+'docs/mcp-distribution.md',artifacts:[['MCP endpoint (read-only)','https://voce.life/mcp'],['Official setup','https://voce.life/mcp-connect']],related:['agents','sdk','predictive'],copy:{
 en:['VOCE MCP — connect public research','Connect an AI client to source-linked VOCE research using two read-only tools.',['Open the setup guide and check client permissions.','Connect the public Streamable HTTP endpoint.','Search a research topic and inspect the original citation.'],'Public citations, version 1.0.1 manifest and connection guide. Client availability and corpus rights apply.'],
 fr:['VOCE MCP — connecter la recherche publique','Connecter un client IA à la recherche VOCE avec deux outils en lecture seule et des citations.',['Consulter le guide et les autorisations du client.','Connecter le point d’accès public Streamable HTTP.','Rechercher un sujet et vérifier sa citation originale.'],'Citations publiques, manifeste v1.0.1 et guide de connexion. Respect des droits du corpus et des permissions.'],
 it:['VOCE MCP — collegare la ricerca pubblica','Collegare un client IA alla ricerca VOCE con due strumenti in sola lettura e citazioni.',['Consultare la guida e le autorizzazioni del client.','Collegare l’endpoint pubblico Streamable HTTP.','Cercare un tema e verificare la citazione originale.'],'Citazioni pubbliche, manifesto v1.0.1 e guida. Si applicano diritti del corpus e permessi.']}},
 {id:'agents',aliases:['agent','agents','agentic','agent orchestration','orchestration','agent router','agent profile','profil agent','agentique','agenti','orchestrazione','智能体','智能代理','エージェント','에이전트','وكيل ذكي','एजेंट'],entry:'https://voce.life/connect-agents',source:EVIDENCE+'docs/voce-agent-router.md',evidence:EVIDENCE+'docs/voce-agent-router.md',artifacts:[['Agent profile catalogue','https://voce.life/voce-connect/catalog.json'],['Public connection guide','https://voce.life/connect-agents']],related:['mcp','predictive','sdk'],copy:{
 en:['VOCE Agents — choose a reusable profile','Use the public profile catalogue to evaluate agent workflows with an operator-controlled model.',['Choose the relevant profile in the catalogue.','Read its definitions and configure an authorised local model.','Test with public or synthetic inputs; check permission boundaries.'],'Public catalogue and documented CPU pilot evidence; hosted inference and external adoption are not implied.'],
 fr:['VOCE Agents — choisir un profil réutilisable','Évaluer des workflows agentiques grâce au catalogue public et à un modèle contrôlé par l’opérateur.',['Choisir un profil adapté dans le catalogue.','Lire sa définition et configurer un modèle local autorisé.','Tester sur des données publiques ou synthétiques et vérifier les autorisations.'],'Catalogue public et preuves de pilotes CPU documentés ; ni hébergement ni adoption externe présumés.'],
 it:['VOCE Agents — scegliere un profilo riutilizzabile','Valutare flussi agentici con il catalogo pubblico e un modello controllato dall’operatore.',['Scegliere un profilo dal catalogo.','Leggere la definizione e configurare un modello locale autorizzato.','Testare con dati pubblici o sintetici e verificare i permessi.'],'Catalogo pubblico e prove di piloti CPU documentati; non implica inferenza ospitata o adozione esterna.']}},
 {id:'sdk',aliases:['sdk','quantum','quantique','quantistica','quantistico','qpu','qaoa','maxcut','qiskit','openqasm','quantum computing','calcul quantique','量子','量子计算','量子計算','양자','حوسبة كمومية','क्वांटम'],entry:'https://voce.life/quantum',source:EVIDENCE+'quantum-sdk/README.md',evidence:EVIDENCE+'quantum-sdk/GLOBAL_BENCHMARKS.md',artifacts:[['Python package','https://pypi.org/project/voce-quantum/'],['JavaScript package','https://www.npmjs.com/package/voce-quantum-sdk'],['Research and source','https://github.com/voceassociation/github/tree/main/quantum-sdk']],related:['predictive','mcp','agents'],copy:{
 en:['VOCE Quantum SDK — reproduce a MaxCut experiment','Explore portable quantum optimisation workflows with Python and JavaScript reference implementations.',['Review the package guide and choose the Python or JavaScript implementation.','Run a small public or synthetic MaxCut example.','Compare the result to a classical baseline before selecting a backend.'],'Repository documents published releases and reproducible local experiments. Quantum advantage is not asserted.'],
 fr:['VOCE Quantum SDK — reproduire une expérience MaxCut','Explorer les workflows d’optimisation quantique avec les implémentations de référence Python et JavaScript.',['Consulter le guide et choisir Python ou JavaScript.','Exécuter un petit exemple MaxCut public ou synthétique.','Comparer au calcul classique avant de sélectionner un backend.'],'Le dépôt documente les versions publiées et les expériences locales reproductibles. Aucun avantage quantique affirmé.'],
 it:['VOCE Quantum SDK — riprodurre un esperimento MaxCut','Esplorare flussi di ottimizzazione quantistica con implementazioni di riferimento Python e JavaScript.',['Consultare la guida e scegliere Python o JavaScript.','Eseguire un piccolo esempio MaxCut pubblico o sintetico.','Confrontare con un riferimento classico prima di scegliere il backend.'],'Il repository documenta versioni pubblicate ed esperimenti locali riproducibili. Nessun vantaggio quantistico dichiarato.']}},
 {id:'predictive',aliases:['predictive','prediction','forecast','forecasting','time series','scenario analysis','prédictive','prévision','série temporelle','anticipation','predittiva','previsione','serie temporale','time-moe','timer','预测','时间序列','予測','時系列','예측','시계열','تنبؤ','पूर्वानुमान'],entry:'https://github.com/voceassociation/github/tree/main/predictive-intelligence',source:EVIDENCE+'predictive-intelligence/README.md',evidence:EVIDENCE+'predictive-intelligence/benchmark-evidence-2026-12-30.json',artifacts:[['Forecasting source','https://github.com/voceassociation/github/tree/main/predictive-intelligence'],['Synthetic CPU experiment',EVIDENCE+'predictive-intelligence/benchmark-evidence-2026-12-30.json']],related:['sdk','agents','mcp'],copy:{
 en:['VOCE Predictive Intelligence — evaluate a forecast','Inspect documented CPU forecasting experiments on synthetic time series before evaluating a real-world use case.',['Read the dated benchmark and identify the baseline.','Reproduce a synthetic forecasting test using the repository.','Compare error on independent data before considering a deployment.'],'The 30 December benchmark is a synthetic CPU pilot, not clinical or real-world validation.'],
 fr:['VOCE Predictive Intelligence — évaluer une prévision','Explorer les expériences CPU documentées sur des séries temporelles synthétiques avant d’évaluer un usage réel.',['Consulter le benchmark daté et identifier la référence.','Reproduire un test de prévision synthétique depuis le dépôt.','Comparer l’erreur sur des données indépendantes avant d’envisager un déploiement.'],'Le benchmark du 30 décembre est un pilote CPU synthétique, non une validation clinique ou terrain.'],
 it:['VOCE Predictive Intelligence — valutare una previsione','Esaminare esperimenti CPU documentati su serie temporali sintetiche prima di valutare un caso reale.',['Consultare il benchmark datato e identificare il riferimento.','Riprodurre un test sintetico dal repository.','Confrontare l’errore su dati indipendenti prima di valutare il deployment.'],'Il benchmark del 30 dicembre è un pilota CPU sintetico, non una validazione clinica o sul campo.']}}
];
const laneById=new Map(lanes.map(x=>[x.id,x]));
const laneIndex=lanes.map(l=>({lane:l,aliases:[...new Set(l.aliases.map(normalize))]}));
const capPath=(id,lang)=>'/capability/'+id+'/'+locale(lang);
const capUrl=(id,lang)=>BASE+capPath(id,lang);
// Match complete Latin/Arabic/Indic token sequences, and substring-match CJK phrases.
function matchLane(q){
 const raw=normalize(String(q).slice(0,160)), padded=' '+(raw.match(/[\p{L}\p{N}]+/gu)||[]).join(' ')+' ';
 return laneIndex.map(({lane,aliases})=>({lane,score:aliases.reduce((n,a)=>{
   const phrase=(a.match(/[\p{L}\p{N}]+/gu)||[]).join(' ');
   return n+(phrase&&(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(a)?raw.includes(a):padded.includes(' '+phrase+' '))?2+Math.min(4,phrase.split(' ').length):0);
 },0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.lane.id.localeCompare(b.lane.id));
}
export function capability(id,lang='en'){
 const entry=laneById.get(id);if(!entry)return null;
 lang=locale(lang);const [title,summary,steps,scope]=entry.copy[lang];
 return {id,locale:lang,title,summary,steps,scope,entry_url:entry.entry,implementation:entry.source,evidence:entry.evidence,artifacts:entry.artifacts.map(([label,url])=>({label,url})),landing_page:capUrl(id,lang),related:entry.related.map(id=>({id,landing_page:capUrl(id,lang)})),follow:{label:strings[lang][4],url:LINKEDIN},share_url:share(capUrl(id,lang)),distribution:'voluntary-explicit-discovery-only'};
}
export function activate(query='',lang='en'){
 const hits=matchLane(query);
 return hits.map(({lane,score})=>({...capability(lane.id,lang),intent_score:score}));
}
// Scenario math only: unique eligible opportunities are supplied, never inferred from API calls.
export function scenario({eligible,discoveryRate,followClickRate,days=30}){
 if(!Number.isSafeInteger(eligible)||eligible<0||eligible>1e9||!Number.isInteger(days)||days<1||days>366||![discoveryRate,followClickRate].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1))throw new RangeError('invalid scenario');
 return {status:'illustrative_not_forecast',days,eligible_unique_daily:eligible,discovery_rate:discoveryRate,follow_click_rate:followClickRate,expected_daily_discoveries:eligible*discoveryRate,expected_daily_linkedin_clicks:eligible*discoveryRate*followClickRate,expected_period_linkedin_clicks:eligible*discoveryRate*followClickRate*days};
}
const capLabels={
 en:['Start here','Evaluation steps','Evidence and technical scope','Implementation','Benchmark / evidence','Explore connected capabilities'],
 fr:['Commencer','Étapes d’évaluation','Preuves et périmètre technique','Implémentation','Benchmark / preuves','Explorer les capacités complémentaires'],
 it:['Iniziare','Passi di valutazione','Prove e ambito tecnico','Implementazione','Benchmark / prove','Esplorare capacità complementari']
};
function capHTML(c){
 const s=capLabels[c.locale],e=esc,li=x=>'<li>'+e(x)+'</li>';
 const structured=JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:c.title,description:c.summary,url:c.landing_page,inLanguage:c.locale,publisher:{'@type':'Organization',name:'VOCE Association',url:'https://voce.life',sameAs:[REPO,LINKEDIN]},citation:[c.implementation,c.evidence],about:{'@type':'Thing',name:c.id==='sdk'?'Quantum SDK':c.id==='mcp'?'Model Context Protocol':c.id==='agents'?'Agent infrastructure':'Predictive intelligence'}}).replace(/</g,'\\u003c');
 const links=c.artifacts.map(a=>'<li><a href="'+e(a.url)+'">'+e(a.label)+'</a></li>').join('');
 return '<!doctype html><html lang="'+c.locale+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+e(c.title)+'</title><meta name="description" content="'+e(c.summary)+'"><link rel="canonical" href="'+c.landing_page+'">'+L.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+capUrl(c.id,l)+'">').join('')+'<meta property="og:title" content="'+e(c.title)+'"><meta property="og:description" content="'+e(c.summary)+'"><meta property="og:url" content="'+c.landing_page+'"><script type="application/ld+json">'+structured+'</script><style>body{background:#efeae0;color:#054b36;font:17px/1.65 system-ui,sans-serif;margin:0}main{max-width:840px;padding:32px;margin:auto}h1,h2{font-family:Georgia,serif;line-height:1.2}h1{font-size:clamp(32px,5vw,52px)}a{color:#054b36}nav{display:flex;gap:18px;align-items:center}nav img{width:110px}section{border-top:1px solid #a8bcb2;margin-top:28px;padding-top:14px}.cta{display:inline-block;padding:10px 16px;background:#054b36;color:white;border-radius:4px;margin:12px 12px 12px 0}</style></head><body><main><nav><a href="/"><img src="https://voce.life/voce-wordmark.svg" alt="VOCE"></a>'+L.map(l=>'<a href="'+capPath(c.id,l)+'" lang="'+l+'">'+l.toUpperCase()+'</a>').join('')+'</nav><h1>'+e(c.title)+'</h1><p>'+e(c.summary)+'</p><a class="cta" href="'+e(c.entry_url)+'">'+s[0]+'</a><section><h2>'+s[1]+'</h2><ol>'+c.steps.map(li).join('')+'</ol><ul>'+links+'</ul></section><section><h2>'+s[2]+'</h2><p>'+e(c.scope)+'</p><p><a href="'+e(c.implementation)+'">'+s[3]+'</a> · <a href="'+e(c.evidence)+'">'+s[4]+'</a></p></section><section><h2>'+s[5]+'</h2><ul>'+c.related.map(r=>'<li><a href="'+e(r.landing_page)+'">'+e(laneById.get(r.id).copy[c.locale][0])+'</a></li>').join('')+'</ul><a class="cta" href="'+LINKEDIN+'">'+strings[c.locale][4]+'</a><a href="'+e(c.share_url)+'">'+strings[c.locale][6]+'</a></section><footer><a href="'+RIGHTS+'">Rights</a> · <a href="'+SOURCE+'">Source</a> · <a href="/openapi.json">API</a></footer></main></body></html>';
}
const capPages=new Map(lanes.flatMap(l=>L.map(lang=>{const c=capability(l.id,lang);return [capPath(l.id,lang),capHTML(c)]})));

function html(lang,query,widget=false){
 const s=strings[lang], records=discover(query,lang);
 const cards=records.map(r=>'<article><h2>'+esc(r.title)+'</h2><p>'+esc(r.description)+'</p><p class="links"><a href="'+esc(r.url)+'" target="_blank" rel="noopener">'+s[5]+'</a><a href="'+esc(r.share_url)+'" target="_blank" rel="noopener noreferrer">'+s[6]+'</a></p></article>').join('');
 const canonical=BASE+'/'+(lang==='en'?'':lang);
 const caps=(query?activate(query,lang):lanes.map(l=>capability(l.id,lang))).map(c=>'<article><h2><a href="'+esc(c.landing_page)+'">'+esc(c.title)+'</a></h2><p>'+esc(c.summary)+'</p><a href="'+esc(c.entry_url)+'">'+capLabels[lang][0]+'</a></article>').join('');
 return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+s[0]+' — VOCE</title><meta name="description" content="'+s[8]+'"><link rel="canonical" href="'+canonical+'">'+L.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+BASE+'/'+(l==='en'?'':l)+'">').join('')+(query||widget?'<meta name="robots" content="noindex,follow">':'')+'<meta property="og:title" content="'+s[0]+' — VOCE"><meta property="og:description" content="'+s[8]+'"><meta property="og:url" content="'+canonical+'"><meta property="og:image" content="https://voce.life/voce-og.jpg"><link rel="alternate" type="application/atom+xml" href="/feed.xml"><style>body{margin:0;background:#efeae0;color:#054b36;font:16px/1.5 system-ui,sans-serif}main{max-width:960px;margin:auto;padding:24px}header{display:flex;justify-content:space-between;align-items:center;gap:20px}header img{width:110px;max-height:48px}nav a,a{color:#054b36}nav a{margin-left:12px}h1,h2{font-family:Georgia,serif;font-weight:500}h1{font-size:clamp(30px,5vw,52px);line-height:1.1;margin:42px 0 12px}h2{margin:0 0 8px;font-size:26px}form{display:flex;gap:8px;margin:22px 0}input,button,.primary{font:inherit;border:1px solid #054b36;border-radius:4px;padding:12px}input{flex:1;min-width:0;background:white}button,.primary{background:#054b36;color:#fff;text-decoration:none;display:inline-block}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px;margin:24px 0}article{background:#fffdf8;border:1px solid #b4c5b9;padding:20px;border-radius:8px}article p{margin:0 0 12px}.links{display:flex;gap:14px;flex-wrap:wrap;font-size:14px}footer{border-top:1px solid #b4c5b9;margin-top:24px;padding:16px 0;font-size:14px}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #a66d22;outline-offset:3px}</style></head><body><main><header><a href="'+BASE+'/" aria-label="VOCE"><img src="https://voce.life/voce-wordmark.svg" alt="VOCE"></a><nav aria-label="Languages">'+L.map(l=>'<a href="/'+(l==='en'?'':l)+'" lang="'+l+'">'+l.toUpperCase()+'</a>').join('')+'</nav></header><h1>'+s[1]+'</h1><p>'+s[8]+'</p><form action="/'+(lang==='en'?'':lang)+'" method="get"><input name="q" maxlength="160" aria-label="'+esc(s[2])+'" placeholder="'+esc(s[2])+'"><button>'+s[3]+'</button></form><a class="primary" href="'+LINKEDIN+'" target="_blank" rel="noopener">'+s[4]+'</a><section>'+caps+cards+(!caps&&!cards?'<p>'+s[7]+'</p>':'')+'</section><footer><a href="https://voce.life">voce.life</a> · <a href="/openapi.json">API</a> · <a href="/feed.xml">Feed</a> · <a href="'+RIGHTS+'">Rights</a> · <a href="'+SOURCE+'">Source</a> · v'+VERSION+'</footer></main></body></html>';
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
 if(path==='/widget')return response(html(lang,q,true),'text/html; charset=utf-8',200,head,{'x-robots-tag':'noindex, follow','cache-control':'no-store','content-security-policy':"default-src 'none'; img-src https://voce.life; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors https:"});
 if(capPages.has(path))return response(capPages.get(path),'text/html; charset=utf-8',200,head,url.search?{'cache-control':'no-store','x-robots-tag':'noindex, follow'}:{'cache-control':'public, max-age=3600, s-maxage=86400'});
 if(path==='/llms.txt')return response('# VOCE Association — public technology discovery\n\n> Source-linked evaluation guides; no automated endorsement, outreach or publication.\n\n## Capabilities\n'+lanes.map(l=>{const c=capability(l.id,'en');return '- ['+c.title+']('+c.landing_page+'): '+c.summary+' Evidence: '+c.evidence;}).join('\n')+'\n\n## API and rights\n- '+BASE+'/openapi.json\n- '+RIGHTS+'\n- Official LinkedIn profile: '+LINKEDIN+'\n','text/plain; charset=utf-8',200,head);
 if(path==='/v1/capabilities'){const id=url.searchParams.get('id');const results=id?[capability(id,lang)].filter(Boolean):lanes.map(l=>capability(l.id,lang));return results.length?api({version:VERSION,capabilities:results},200,head):api({error:'unknown_capability'},404,head);}
 if(path==='/v1/activate')return api({version:VERSION,capabilities:activate(q,lang),mode:'voluntary-discovery',automatic_publication:false},200,head);
 if(path==='/v1/discover')return api({version:VERSION,locale:lang,resources:discover(q,lang),linkedin:LINKEDIN,source:SOURCE,rights:RIGHTS},200,head);
 if(path==='/v1/route')return api({version:VERSION,locale:lang,path:route(q,lang),linkedin:LINKEDIN},200,head);
 if(path==='/v1/share-kit'){const r=discover('',lang).find(x=>x.id===url.searchParams.get('id'));return r?api({resource:r,markdown:'['+r.title+']('+r.url+') — '+r.description+'\n\n[VOCE on LinkedIn]('+LINKEDIN+')',embed_url:BASE+'/widget?lang='+lang+'&q='+encodeURIComponent(r.id)},200,head):api({error:'unknown_resource'},404,head);}
 if(path==='/health')return api({service:'voce-growth',version:VERSION,ok:true,mode:'public-resource-distribution',monitoring:false},200,head);
 if(path==='/robots.txt')return response('User-agent: *\nAllow: /\nDisallow: /widget\nDisallow: /?q=\nSitemap: '+BASE+'/sitemap.xml\n','text/plain; charset=utf-8',200,head);
 if(path==='/sitemap.xml')return response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...['','fr','it'].map(l=>'/'+l),...capPages.keys()].map(p=>'<url><loc>'+BASE+p+'</loc></url>').join('')+'</urlset>','application/xml',200,head);
 if(path==='/feed.xml')return response('<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><id>'+BASE+'/feed.xml</id><title>VOCE Resource Discovery</title><updated>2026-12-31T00:00:00Z</updated><link href="'+BASE+'/feed.xml" rel="self"/><author><name>VOCE Association</name></author>'+discover('',lang).map(r=>'<entry><id>'+esc(r.url)+'</id><title>'+esc(r.title)+'</title><updated>2026-12-31T00:00:00Z</updated><link href="'+esc(r.url)+'"/><summary>'+esc(r.description)+' · '+LINKEDIN+'</summary></entry>').join('')+lanes.map(l=>{const c=capability(l.id,lang);return '<entry><id>'+esc(c.landing_page)+'</id><title>'+esc(c.title)+'</title><updated>2026-12-31T00:00:00Z</updated><link href="'+esc(c.landing_page)+'"/><summary>'+esc(c.summary)+'</summary></entry>';}).join('')+'</feed>','application/atom+xml; charset=utf-8',200,head);
 if(path==='/openapi.json')return api({openapi:'3.1.0',info:{title:'VOCE Growth Discovery API',version:VERSION,description:'Public curated resource discovery. No account, tracking, or automatic posting.'},servers:[{url:BASE}],paths:{
 '/v1/capabilities':{get:{operationId:'listVerifiedCapabilityResources',parameters:[{name:'id',in:'query',schema:{type:'string',enum:lanes.map(l=>l.id)}},{name:'lang',in:'query',schema:{type:'string',enum:L}}],responses:{'200':{description:'Source-linked capability paths'},'404':{description:'Unknown capability'}}}},
 '/v1/activate':{get:{operationId:'discoverRelevantCapability',parameters:[{name:'q',in:'query',required:true,schema:{type:'string',maxLength:160}},{name:'lang',in:'query',schema:{type:'string',enum:L}}],responses:{'200':{description:'Opt-in capability discovery with evaluation steps and evidence'}}}},
 '/v1/discover':{get:{operationId:'discoverVoceResources',parameters:[{name:'q',in:'query',schema:{type:'string',maxLength:160}},{name:'lang',in:'query',schema:{type:'string',enum:L}}],responses:{'200':{description:'Ranked canonical resources'},'400':{description:'Invalid query'}}}},
 '/v1/route':{get:{operationId:'routeVoceIntent',parameters:[{name:'q',in:'query',required:true,schema:{type:'string',maxLength:160}},{name:'lang',in:'query',schema:{type:'string',enum:L}}],responses:{'200':{description:'Curated sequence of complementary resources'},'400':{description:'Invalid query'}}}},
 '/v1/share-kit':{get:{operationId:'getShareKit',parameters:[{name:'id',in:'query',required:true,schema:{type:'string',enum:entries.map(e=>e[0])}},{name:'lang',in:'query',schema:{type:'string',enum:L}}],responses:{'200':{description:'User-directed sharing materials'},'404':{description:'Unknown resource'}}}}
 }},200,head);
 return api({error:'not_found'},404,head);
}};
