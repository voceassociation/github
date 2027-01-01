const HOT_FETCH_IDS=new Set(["topic:agents","topic:academy","topic:atlas","topic:health","topic:health-fr","topic:health-it","topic:tech-fr","topic:tech-en","topic:tech-it","topic:cognitive","topic:applied","topic:post-saas","topic:conformance","topic:argos","topic:legis","topic:rights","topic:philanthropy","topic:standards","topic:research","topic:infrastructure","topic:compute","topic:compute-benchmark","topic:quantum","topic:post-quantum","topic:intelligence","topic:academy-courses","topic:scientific-publications","topic:media-capital","topic:industrial-networks","topic:capital","topic:health-research","topic:education-capital"]);
const HOT_KEYS=new Set(["audit","research","hybrid computing","agent identity","agent permissions","ai governance","post quantum cryptography","quantum computing","hybrid cpu gpu qpu","open benchmark","intelligence api","scientific publications","medical research","education courses","intellectual capital","oncology","genomics","rehabilitation robotics","cognition","post saas mcp","retinal screening","mammographie dxa","esoscheletri","oncologie","agents","academy public archive","academy","atlas","health documentary research","health","sante recherche documentaire","health fr","salute ricerca documentaria","health it","technologies medicales prevention","tech fr","medical technology prevention","tech","tecnologie mediche prevenzione","tech it","human cognitive assurance","cognitive","applied","post saas","agent conformance","conformance","argos","legis","legis access rights","rights","philanthropy","standards","agent infrastructure reference","infrastructure","compute hybrid cpu gpu qpu","compute","open benchmark computing evidence","compute benchmark","quantum hybrid computing research","quantum","post quantum security cryptographic resilience","post quantum","intelligence api public service documentation","intelligence","academy public course catalogue","academy courses","scientific publications research outputs","media editorial intellectual assets","media capital","international scientific industrial networks","industrial networks","intellectual capital strategic ecosystem","capital","medical scientific research intellectual capital","health research","education knowledge learning assets","education capital"]);
const HOT_INDEX_SHA="e748d964642c97fc8fa1edae4d738915cbd65a63ada0c9818d689e03ecd6c4b4";
import {indexedQuery} from './voce-search-vocabulary.mjs';
import {BASE,RIGHTS,LIMIT,plain,own,idOK,toolError} from './voce-public-mcp.mjs';
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const STOP=new Set('a an the and or of for to in on with what how is are about can you me find search please voce un une des de du la le les et en sur pour par avec que qui quoi comment quels quelles est sont dans une il lo gli i di del della dei delle e o per con come quale quali che su nel nella'.split(' '));
const words=s=>[...new Set(normalize(s).split(' ').filter(x=>x.length>=2&&!STOP.has(x)))].slice(0,8);
const allowedPages=new Set(['agents','health-agent','archive','cours','atlas','applied','applied/post-saas','human-cognitive-assurance','agent-conformance','argos','legis','legis/help','legis/aide','legis/aiuto','philanthropy','research','standards','agent-infrastructure','governance','compute','quantum','post-quantum','intelligence','intellectual-capital','publications']);
function publicURL(s){
 try{const u=new URL(s);if(u.origin!==BASE||u.username||u.password||u.search)return false;
 const p=u.pathname.replace(/^\/(?:fr\/|it\/)?/,'').replace(/\/$/,'');
 if(/^archive\/\d{4}\/\d{2}\/\d{2}\/[a-zA-Z0-9%_-]+$/.test(p)&&!u.hash)return true;
 if(!allowedPages.has(p))return false;
 if(!u.hash)return true;
 if(p==='compute')return new Set(['#compute','#intelligence-api','#open-benchmark']).has(u.hash);
 if(p==='intellectual-capital')return new Set(['#technology','#security','#research','#education','#media','#networks']).has(u.hash);
 return p==='health-agent'&&(u.hash==='#medical-technologies'||/^#medical-tech-[a-z-]+$/.test(u.hash));
 }catch{return false}
}
const preparedTitles=new WeakMap();
const preparedIds=new WeakMap();
// Fixed public topics only: never retain arbitrary client queries or request identifiers.
// The WeakMap is tied to the validated index snapshot, so reloads cannot serve old hits.
const publicSearchResults=new WeakMap();
const publicQueryKeys=new Set([
 'agent identity','agent permissions','ai governance','post quantum cryptography',
 'quantum computing','hybrid cpu gpu qpu','open benchmark','intelligence api',
 'scientific publications','medical research','education courses','intellectual capital',
 'oncology','genomics','rehabilitation robotics','cognition','post saas mcp',
 'retinal screening','mammographie dxa','esoscheletri','oncologie'
].map(q=>words(indexedQuery(q)).join(' ')));
function findRecord(records,id){
 let index=preparedIds.get(records);
 if(!index){index=new Map();for(const r of records)if(!index.has(r.id))index.set(r.id,r);preparedIds.set(records,index);}
 return index.get(id);
}
const resolvedIndexes=new WeakMap();
async function getIndex(env){
 const binding=env.ASSETS;
 const cached=resolvedIndexes.get(binding);if(cached)return cached;
   const r=await env.ASSETS.fetch(new Request(BASE+'/data/mcp-public-index.json'));
   if(!r.ok)throw Error('Index unavailable');
   const d=await r.json();if(d.schema!==1||!Array.isArray(d.records)||d.records.length>15000)throw Error('Invalid index');
   const records=d.records.filter(x=>plain(x)&&idOK(x.id)&&typeof x.title==='string'&&x.title.length<=360&&publicURL(x.url)&&typeof x.text==='string'&&x.text.length<=1500&&typeof x.keywords==='string'&&x.keywords.length<=2500&&(x.kind==='archive-citation'||x.kind==='topic-overview'));

 resolvedIndexes.set(binding,records);return records;
}
const FETCH_SHARD_DIGESTS=["a2467ad222adcae22c842c58a603a98692b684fc864bdb9df5704bffce22cc7e","37ee848abdcd1fb6d4c0aadeb9c8e09060784197c13ecf8de13d64fe604316fc","399058e89d2b64da6e5bccc5993fa0030c04fe135c3ae4ec643de819c57d5368","0fddaebd251b08fe5be49452bdfef27975f772e47d4afeb223375574a83dfdf6","29c312900e2f2c3e7e71e7d3e8011d79a3f3c20b916f25c9222ffbf1526883a3","88b9aacf6501df450a0ab9c0bebb024b7c78ce118d6618a07aa5c31dd9d11482","23a0ab091bb6f780bb6b3494a4d237872501d3afc281d4bdc458c1b585d80bc8","6e501f440f45af9e80744d12787a64e2c52df3d1c44780112ad502aa3792d193","22d91caf1d6607764b95b9711d0791360be3f8c2861f4f1493a7f84c318e2c77","eee10e3d1b9115d5e8d287432a52cbf4465bbc0ccdfc5fbd2ffce1d3b0762006","d3f7e683d671173f045b56f42c5ffc74239c02ab45ca303f1a33533ddb0e5178","f20b2be610a8b4176e73d21e46de218ef4928d2ddd91b7192f288c7647c92794","f74231d74c67ed34a6cc984f7bd2c401a02fe1bb7ab1b931f80fcf50492a5749","0a3d3158d0185d5c9add0947861f3724b74e51885cd1ec8071ca90727956fa1e","666a0cc041384f5cf13536e1e605dba326e4e08cb6bfaeebe976b6fb5d3371b7","46554260f6bd9a6cb3c3d17b18565ac54c32a5fade6edc09913581be1bb0fe7d","c56fb7053fcf4daf416b30afb5c5124322581c3b50b0dcd08a86d2f62d8e7469","0cddb50cbfb3c2e06600b9ee7204d84337e61d175913223bbb82e10c39d19048","6ae0da25d53c14a54b38b63d3798cdd556dbbdf56032a4fdf115e1da98829012","fdb2b43fbda96e8a18ecdf7b5a48194b81fab72db948cfff766d96c611b8cfad","f339729a03630936702a22305c676f4526c2a92c059f9690cdfa3fe2a14901e1","477d1a04a46894fb6d09cd31e8ea363b1f35d142c7b94b8150efa0777d7295c5","36f501ef5548b85bd93ad9be769bd75b1bd4ef0f37699b5571fb8194d6ee92f4","bf8a6c155b7d7a22347e58ed80ae7e3c1e5226dea468854052b95c39bae77621","151e80d786206ac1711537005d8a6996117e0da942dac86571bfb9467bee947c","8255e4266ce2afd9114f91b72937ff583fe593cd672d231fc22dfc01ddc9c283","b077d4ba5455277b755ba2d5592ef08bb21498f1afc8eeb9c87d5df933f6e244","2c4f374a8aab506bf4717bbfb1cb319e7bfe2706445ab9a8c77ae11ab3d9dc68","b463ef13974d6d9ca7d0331e69a70943cb3cd5066fc18329fa47ef85d717561c","04db11c28b69fc6a8bd7d1505a4790bdb20078cd5724c416d377664c05219ac4","bfe7604821d022235b3b9299bb0be97b15ff0ad8497278a7327319d04dde3761","b090fda86f2015210bcda946125b9eb11df91ead47a4e53d0350ab46fdb27a55"];
const fetchBucket=id=>{let hash=2166136261;for(let i=0;i<id.length;i++){hash^=id.charCodeAt(i);hash=Math.imul(hash,16777619);}return hash>>>27;};
const resolvedShards=new WeakMap();
async function fetchRecord(env,id){
 const binding=env.ASSETS, full=resolvedIndexes.get(binding);
 if(full)return findRecord(full,id);
 const n=fetchBucket(id);
 let shards=resolvedShards.get(binding);
 if(!shards){shards=new Map();resolvedShards.set(binding,shards);}
 if(shards.has(n))return shards.get(n).get(id);
 try{
  const response=await binding.fetch(new Request(BASE+'/data/mcp-fetch-'+n+'.json'));
  if(!response.ok)throw Error('Shard unavailable');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength>524288)throw Error('Shard too large');
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==FETCH_SHARD_DIGESTS[n])throw Error('Shard digest mismatch');
  const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(d.schema!==1||d.indexSHA256!==HOT_INDEX_SHA||d.shard!==n||!Array.isArray(d.records))throw Error('Invalid shard');
  const map=new Map();
  for(const x of d.records){
   if(!plain(x)||!idOK(x.id)||fetchBucket(x.id)!==n||map.has(x.id)||typeof x.title!=='string'||x.title.length>360||!publicURL(x.url)||typeof x.text!=='string'||x.text.length>1500||(x.kind!=='archive-citation'&&x.kind!=='topic-overview'))throw Error('Invalid shard record');
   map.set(x.id,x);
  }
  shards.set(n,map);return map.get(id);
 }catch{return findRecord(await getIndex(env),id);}
}
const result=x=>({content:[{type:'text',text:JSON.stringify(x)}],structuredContent:x});
function searchRecords(records,query){
 const tokens=words(indexedQuery(query));if(!tokens.length)return [];
 // The key is used for lookup only; write exclusively under the fixed public vocabulary.
 const key=tokens.join(' ');
 const known=publicQueryKeys.has(key);
 let cache;
 if(known){
   cache=publicSearchResults.get(records);
   if(!cache){cache=new Map();publicSearchResults.set(records,cache);}
   if(cache.has(key))return cache.get(key);
 }
 const scored=[];
 const minimum=Math.min(2,Math.ceil(tokens.length/2));
 const weights=tokens.map(t=>t.length>=4?3:1);
 const ceiling=5*tokens.length;
 const compare=(a,b)=>b.score-a.score||b.date.localeCompare(a.date)||a.x.id.localeCompare(b.x.id);
 for(const x of records){
   const keys=x.keywords;
   let score=0,matched=0;
   for(let i=0;i<tokens.length;i++){if(keys.includes(tokens[i])){matched++;score+=weights[i]}}
   if(matched<minimum)continue;
   if(x.kind==='topic-overview')score+=4;
   // Strict score bound only: never prune equal scores, whose date/ID may win.
   if(scored.length===LIMIT&&score+ceiling<scored[LIMIT-1].score)continue;
   let title=preparedTitles.get(x);
   if(title===undefined){title=normalize(x.title);preparedTitles.set(x,title);}
   for(const t of tokens){if(title.includes(t))score+=5}
   if(scored.length===LIMIT&&score<scored[LIMIT-1].score)continue;
   const candidate={x,score,date:String(x.date||'')};
   // Maintain only the best unique citation URLs, preserving stable tie ordering.
   if(scored.length===LIMIT&&compare(candidate,scored[LIMIT-1])>=0)continue;
   const duplicate=scored.findIndex(item=>item.x.url===x.url);
   if(duplicate!==-1){if(compare(candidate,scored[duplicate])>=0)continue;scored.splice(duplicate,1);}
   let position=scored.length;
   while(position>0&&compare(candidate,scored[position-1])<0)position--;
   scored.splice(position,0,candidate);
   if(scored.length>LIMIT)scored.pop();
 }
 const hits=scored.map(({x})=>({id:x.id,title:x.title,url:x.url}));
 if(known)cache.set(key,hits);
 return hits;
}
export async function executePublicTool(p,a,env,discovery,ok) {
     if(p.name==='search'){
       const key=words(indexedQuery(a.query)).join(' ');
       if(HOT_KEYS.has(key)){
         const {HOT_SEARCH,INDEX_SHA256}=await import('./hot-search.generated.mjs');
         if(INDEX_SHA256===HOT_INDEX_SHA&&own(HOT_SEARCH,key))return discovery(HOT_SEARCH[key]);
       }
     }
     if(p.name==='fetch'&&HOT_FETCH_IDS.has(a.id)){
       const {HOT_FETCH,INDEX_SHA256}=await import('./hot-fetch.generated.mjs');
       if(INDEX_SHA256===HOT_INDEX_SHA&&own(HOT_FETCH,a.id))return discovery(HOT_FETCH[a.id]);
     }
     if(p.name==='search')return ok(result({results:searchRecords(await getSearchIndex(env),a.query)}));
     const x=await fetchRecord(env,a.id);
     if(!x)return ok(toolError('Public citation record not found. Run search again.'));
     return ok(result({id:x.id,title:x.title,url:x.url,text:x.text,metadata:{publisher:'VOCE Association',type:x.kind,language:x.lang||'und',date:x.date||null,rights:RIGHTS,scope:x.kind==='archive-citation'?'Bounded excerpt; read the canonical article for context.':'Editorial overview; consult the canonical page and underlying sources.',citation:'VOCE Association, '+x.title+(x.date?', '+x.date:'')+', '+x.url}}));
}
const SEARCH_PROJECTION_SHA='bdaf0a0306b4fbf09f3cdf3461407cecbbbad6a60edfed1e0609c9255fabf0ed';
const searchProjections=new WeakMap();
async function getSearchIndex(env){
 const b=env.ASSETS, full=resolvedIndexes.get(b);
 if(full)return full;
 const cached=searchProjections.get(b);if(cached)return cached;
 try{
  const r=await b.fetch(new Request(BASE+'/data/mcp-search-index.json'));
  if(!r.ok)throw Error('Search projection unavailable');
  const bytes=await r.arrayBuffer();
  if(bytes.byteLength!==1667394)throw Error('Search projection size');
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==SEARCH_PROJECTION_SHA)throw Error('Search projection digest');
  const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(d.schema!==1||d.indexSHA256!==HOT_INDEX_SHA||!Array.isArray(d.records)||d.records.length!==1981)throw Error('Invalid search projection');
  searchProjections.set(b,d.records);return d.records;
 }catch{return getIndex(env);}
}
