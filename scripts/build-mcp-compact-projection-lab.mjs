// EXPERIMENT ONLY — rejected on 30 Dec 2026: compact projection reduced bytes but worsened local handler p95. Do not deploy.
// Usage: node scripts/build-mcp-compact-projection-lab.mjs <verified-v7-dir> <new-output-dir>
import {readFile,writeFile,cp} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [source,target]=process.argv.slice(2).map(x=>resolve(x));
assert(source&&target&&source!==target);
const h=x=>createHash('sha256').update(x).digest('hex');
const manifest=JSON.parse(await readFile(join(source,'release-manifest.json')));
const path='data/mcp-search-index.json';
const prior=await readFile(join(source,'assets',path));
assert.equal(h(prior),manifest.assets[path].sha256);
const old=JSON.parse(prior);
assert.equal(old.indexSHA256,manifest.indexSHA256);
assert.equal(old.records.length,manifest.records);
const original=await readFile(join(source,'voce-public-mcp.mjs'),'utf8');
assert.equal(h(original),manifest.moduleSHA256['voce-public-mcp.mjs']);
const prefix='https://voce.life';
assert(old.records.every(x=>x.url.startsWith(prefix+'/')&&['archive-citation','topic-overview'].includes(x.kind)));
const compact=JSON.stringify({schema:2,indexSHA256:old.indexSHA256,records:old.records.map(x=>[x.id,x.title,x.url.slice(prefix.length),x.date,x.kind==='topic-overview'?1:0,x.keywords])});
const sha=h(compact);
function once(a,b){assert.equal(candidate.split(a).length,2,a);candidate=candidate.replace(a,b);}
let candidate=original;
once("const SEARCH_PROJECTION_SHA='"+h(prior)+"';","const SEARCH_PROJECTION_SHA='"+sha+"';");
once('bytes.byteLength!=='+prior.length,'bytes.byteLength!=='+Buffer.byteLength(compact));
once('if(d.schema!==1||d.indexSHA256!==HOT_INDEX_SHA||!Array.isArray(d.records)','if(d.schema!==2||d.indexSHA256!==HOT_INDEX_SHA||!Array.isArray(d.records)');
once('searchProjections.set(b,d.records);return d.records;', "const records=d.records.map(([id,title,url,date,kind,keywords])=>({id,title,url:BASE+url,date,kind:kind?'topic-overview':'archive-citation',keywords}));\n  searchProjections.set(b,records);return records;");
await cp(source,target,{recursive:true,errorOnExist:true,force:false});
await writeFile(join(target,'voce-public-mcp.mjs'),candidate);
await writeFile(join(target,'assets',path),compact);
manifest.moduleSHA256['voce-public-mcp.mjs']=h(candidate);
manifest.assets[path]={sha256:sha,bytes:Buffer.byteLength(compact)};
await writeFile(join(target,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const load=async dir=>(await import(pathToFileURL(join(dir,'public-only-entry.mjs')).href)).default;
const a=await load(source),b=await load(target);
const env=dir=>({ASSETS:{fetch:async r=>new Response(await readFile(join(dir,'assets',new URL(r.url).pathname)))}});
const req=(q,id='x"1')=>new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name:'search',arguments:{query:q}}})});
const query=async (m,e,q)=>await (await m.fetch(req(q),e)).text();
const ea=env(source),eb=env(target);
const qs=['governance and health','oncologie clinique','quantum network security','research','agent','安全','__proto__','constructor','not found xyz','人工智能治理','智能体身份','هوية الوكيل','एजेंट की पहचान','エージェントの識別','에이전트 신원',...old.records.filter((_,i)=>i%4===0).map(x=>x.title.slice(0,240))];
for(const q of qs)assert.equal(await query(a,ea,q),await query(b,eb,q),q);
const fallback=await readFile(join(source,'assets/data/mcp-public-index.json'));
for(const kind of ['missing','corrupt','same-size']){
 let reads=0;const e={ASSETS:{fetch:async r=>{reads++;return new URL(r.url).pathname.endsWith('search-index.json')?(kind==='missing'?new Response(null,{status:404}):new Response(kind==='corrupt'?'bad':compact.replace('schema','schemb'))):new Response(fallback)}}};
 assert.equal(await query(b,e,'quantum network security'),await query(a,ea,'quantum network security'));assert.equal(reads,2);
}
console.log(JSON.stringify({parity:qs.length,negativeCases:3,oldBytes:prior.length,newBytes:Buffer.byteLength(compact),sha}));
