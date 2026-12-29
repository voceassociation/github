// Compile public-only dedicated Worker, never deploy or mutate repository inputs.
// node scripts/build-mcp-dedicated-hot.mjs <checkout> <new-output-dir>
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [sourceDir,outputDir]=process.argv.slice(2).map(x=>resolve(x));
assert(sourceDir&&outputDir&&sourceDir!==outputDir);
const from=await readFile(join(sourceDir,'voce-public-mcp.mjs'),'utf8');
const vocab=await readFile(join(sourceDir,'voce-search-vocabulary.mjs'));
const index=await readFile(join(sourceDir,'data/mcp-public-index.json'));
const digest=b=>createHash('sha256').update(b).digest('hex');
const sha=digest(index);
const data=JSON.parse(index);
assert(data.schema===1&&Array.isArray(data.records)&&data.records.length<=15000);
assert.equal(new Set(data.records.map(x=>x.id)).size,data.records.length);
const queries=['agent identity','agent permissions','ai governance','post quantum cryptography','quantum computing','hybrid cpu gpu qpu','open benchmark','intelligence api','scientific publications','medical research','education courses','intellectual capital','oncology','genomics','rehabilitation robotics','cognition','post saas mcp','retinal screening','mammographie dxa','esoscheletri','oncologie'];
const anchor="const records=await getIndex(env);\n     if(p.name==='search')return ok(result({results:searchRecords(records,a.query)}));";
assert.equal(from.split(anchor).length,2,'source changed; review required');
assert(!from.includes('hot-search.generated'),'must use pristine reviewed main source');
await mkdir(outputDir);await mkdir(join(outputDir,'assets','data'),{recursive:true});
await writeFile(join(outputDir,'voce-search-vocabulary.mjs'),vocab);
await writeFile(join(outputDir,'baseline.mjs'),from);
const base=await import(pathToFileURL(join(outputDir,'baseline.mjs')).href);
const env={ASSETS:{fetch:async r=>{assert.equal(new URL(r.url).pathname,'/data/mcp-public-index.json');return new Response(index)}}};
const request=q=>new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:'a"b',method:'tools/call',params:{name:'search',arguments:{query:q}}})});
const hot=Object.create(null);
for(const q of queries){
 const response=await base.handlePublicMcp(request(q),env);const j=await response.json();
 assert.equal(response.status,200);assert(!j.result.isError);assert(Array.isArray(j.result.structuredContent.results));
 hot[q]=j.result.structuredContent.results;
}
const generated='// Generated from exact validated index; rebuild together with assets on every update.\nexport const INDEX_SHA256='+JSON.stringify(sha)+';\nexport const HOT_SEARCH='+JSON.stringify(hot)+';\n';
const code="const HOT_KEYS=new Set("+JSON.stringify(queries)+");\nconst HOT_INDEX_SHA="+JSON.stringify(sha)+";\n"+from.replace(anchor,"if(p.name==='search'&&HOT_KEYS.has(a.query)){\n       const {HOT_SEARCH,INDEX_SHA256}=await import('./hot-search.generated.mjs');\n       if(INDEX_SHA256===HOT_INDEX_SHA&&own(HOT_SEARCH,a.query))return ok(result({results:HOT_SEARCH[a.query]}));\n     }\n     "+anchor);
const entry=`import {handlePublicMcp} from './voce-public-mcp.mjs';
const PATH=/^\\/(?:api\\/)?mcp\\/*$/;
export default {async fetch(request,env){if(!PATH.test(new URL(request.url).pathname))return new Response(null,{status:404,headers:{"cache-control":"no-store","x-content-type-options":"nosniff","x-robots-tag":"noindex"}});return handlePublicMcp(request,{ASSETS:env.ASSETS});}};
`;
const files={'public-only-entry.mjs':entry,'voce-public-mcp.mjs':code,'hot-search.generated.mjs':generated,'voce-search-vocabulary.mjs':vocab};
for(const [name,value] of Object.entries(files))await writeFile(join(outputDir,name),value);
await writeFile(join(outputDir,'assets/data/mcp-public-index.json'),index);
const cand=await import(pathToFileURL(join(outputDir,'voce-public-mcp.mjs')).href);
let reads=0; const e={ASSETS:{fetch:async()=>{reads++;return new Response(index)}}};
for(const q of [...queries,'AI governance',' oncology ','governance and health','印度','安全','oncologie clinique','nonmatching xyz123','quantum','agent','__proto__','constructor','toString']){
 const a=await base.handlePublicMcp(request(q),env);const n=reads;const b=await cand.handlePublicMcp(request(q),e);
 assert.equal(b.status,a.status);assert.deepEqual([...b.headers],[...a.headers]);assert.equal(await b.text(),await a.text());
 if(queries.includes(q))assert.equal(reads,n,'hot path accessed assets');
}
const manifest={indexSHA256:sha,indexBytes:index.length,records:data.records.length,mainSourceSHA256:digest(from),moduleSHA256:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,digest(v)])),hotQueries:queries.length};
await writeFile(join(outputDir,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest));
