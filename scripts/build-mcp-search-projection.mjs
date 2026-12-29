import {readFile,writeFile,cp} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [source,target]=process.argv.slice(2).map(resolvePath=>resolve(resolvePath));
assert(source&&target&&source!==target);
const h=x=>createHash('sha256').update(x).digest('hex');
const manifest=JSON.parse(await readFile(join(source,'release-manifest.json')));
const idx=await readFile(join(source,'assets/data/mcp-public-index.json'));
assert.equal(h(idx),manifest.indexSHA256);
const original=await readFile(join(source,'voce-public-mcp.mjs'),'utf8');
assert.equal(h(original),manifest.moduleSHA256['voce-public-mcp.mjs']);
const data=JSON.parse(idx);
assert.equal(data.records.length,manifest.records);
const projection=JSON.stringify({schema:1,indexSHA256:manifest.indexSHA256,records:data.records.map(({id,title,url,date,kind,keywords})=>({id,title,url,date,kind,keywords}))});
const sha=h(projection);
const code=`const SEARCH_PROJECTION_SHA='${sha}';
const searchProjections=new WeakMap();
async function getSearchIndex(env){
 const b=env.ASSETS, full=resolvedIndexes.get(b);
 if(full)return full;
 const cached=searchProjections.get(b);if(cached)return cached;
 try{
  const r=await b.fetch(new Request(BASE+'/data/mcp-search-index.json'));
  if(!r.ok)throw Error('Search projection unavailable');
  const bytes=await r.arrayBuffer();
  if(bytes.byteLength!==${Buffer.byteLength(projection)})throw Error('Search projection size');
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==SEARCH_PROJECTION_SHA)throw Error('Search projection digest');
  const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(d.schema!==1||d.indexSHA256!==HOT_INDEX_SHA||!Array.isArray(d.records)||d.records.length!==${data.records.length})throw Error('Invalid search projection');
  searchProjections.set(b,d.records);return d.records;
 }catch{return getIndex(env);}
}
`;
const anchor='searchRecords(await getIndex(env),a.query)';
assert.equal(original.split(anchor).length,2);
const candidate=original.replace(anchor,'searchRecords(await getSearchIndex(env),a.query)')+'\n'+code;
await cp(source,target,{recursive:true,errorOnExist:true,force:false});
await writeFile(join(target,'voce-public-mcp.mjs'),candidate);
await writeFile(join(target,'assets/data/mcp-search-index.json'),projection);
manifest.moduleSHA256['voce-public-mcp.mjs']=h(candidate);
manifest.assets['data/mcp-search-index.json']={sha256:sha,bytes:Buffer.byteLength(projection)};
await writeFile(join(target,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const base=(await import(pathToFileURL(join(source,'public-only-entry.mjs')).href)).default;
const cand=(await import(pathToFileURL(join(target,'public-only-entry.mjs')).href)).default;
const env=(dir)=>({ASSETS:{fetch:async r=>new Response(await readFile(join(dir,'assets',new URL(r.url).pathname))) }});
const req=q=>new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search',arguments:{query:q}}})});
const query=async (m,e,q)=>await (await m.fetch(req(q),e)).text();
const a=env(source),b=env(target);
const queries=['governance and health','oncologie clinique','quantum network security','research','agent','安全','__proto__','constructor','not found xyz','人工智能治理','智能体身份','هوية الوكيل','एजेंट की पहचान','エージェントの識別','에이전트 신원',...data.records.filter((_,i)=>i%4===0).map(x=>x.title.slice(0,240))];
let count=0;
for(const q of queries){const expected=await query(base,a,q);assert.deepEqual(await query(cand,b,q),expected,q);count++}
for(const kind of ['corrupt','missing','same-size']){
 let calls=0;
 const e={ASSETS:{fetch:async r=>{calls++;return new URL(r.url).pathname.endsWith('search-index.json')?kind==='missing'?new Response(null,{status:404}):new Response(kind==='corrupt'?'bad':projection.replace('schema','schemb')):new Response(idx)}}};
 assert.equal(await query(cand,e,'quantum network security'),await query(base,a,'quantum network security'));
 assert.equal(calls,2);
}
console.log(JSON.stringify({parity:count,negativeCases:3,indexBytes:idx.length,projectionBytes:Buffer.byteLength(projection),sha}));
