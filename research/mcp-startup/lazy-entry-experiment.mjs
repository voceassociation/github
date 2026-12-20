import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';
const root=path.resolve(process.argv[2]);
const source=await fs.readFile(path.join(root,'art-vault-private-download-entry.js'),'utf8');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,'unexpected entry structure');return s.replace(a,b)};
let lazy=exact(source,"import vault, {privateAccounts} from './art-vault-accounts-entry.js';","");
lazy=exact(lazy," ...vault,","  async scheduled(controller, env, ctx) {\n    const {default:vault}=await import('./art-vault-accounts-entry.js');\n    return vault.scheduled(controller,env,ctx);\n  },");
lazy=exact(lazy,"    if (url.pathname !== '/art/vault/credentials.txt')","    const {default:vault,privateAccounts}=await import('./art-vault-accounts-entry.js');\n    if (url.pathname !== '/art/vault/credentials.txt')");
await fs.writeFile(path.join(root,'startup-lazy-entry.mjs'),lazy);
const builds={};
for(const [mode,entry,splitting] of [['full','art-vault-private-download-entry.js',false],['lazy','startup-lazy-entry.mjs',true]]){
 const dir=path.join(root,'.startup-'+mode);
 const res=await build({absWorkingDir:root,entryPoints:[entry],bundle:true,splitting,format:'esm',platform:'neutral',target:'es2022',outdir:dir,outExtension:{'.js':'.mjs'},metafile:true});
 const outputs=res.metafile.outputs;
 const ep=Object.keys(outputs).find(f=>outputs[f].entryPoint===entry);assert(ep,'entry output missing');
 const seen=new Set();
 function visit(f){if(seen.has(f))return;seen.add(f);for(const i of outputs[f].imports){if(i.kind!=='dynamic-import'&&!i.external){const next=outputs[i.path]?i.path:path.posix.normalize(path.posix.join(path.posix.dirname(f),i.path));assert(outputs[next],next);visit(next)}}}
 visit(ep);
 let raw=0,gzip=0;for(const f of seen){const b=await fs.readFile(path.join(root,f));raw+=b.length;gzip+=gzipSync(b).length}
 const total=Object.values(outputs).reduce((n,o)=>n+o.bytes,0);
 console.log(JSON.stringify({mode,eagerBytes:raw,eagerGzipBytes:gzip,totalBytes:total,eagerModules:seen.size,allModules:Object.keys(outputs).length}));
 builds[mode]={entry:path.join(root,ep),raw,outputs};
}
assert(builds.lazy.raw<builds.full.raw*.5,'bundle split did not reduce eager bytes by at least half');
assert(Object.values(builds.lazy.outputs).some(o=>o.imports.some(i=>i.kind==='dynamic-import')),'no native dynamic import');
const [full,lazyWorker]=await Promise.all(Object.values(builds).map(async x=>(await import(pathToFileURL(x.entry))).default));
assert.deepEqual(Object.keys(full).sort(),Object.keys(lazyWorker).sort(),'handler set changed');
const guard=()=>{throw Error('Unexpected external network')};globalThis.fetch=guard;
const read=async p=>{try{return await fs.readFile(path.join(root,p))}catch(e){if(e.code==='ENOENT'||e.code==='EISDIR')return null;throw e}};
const users=[{username:'voce-admin',password:'synthetic-test-only-owner-123456789',dossiers:['demo']},{username:'artist-test',password:'synthetic-test-only-artist-123456789',dossiers:['demo']}];
const encoder=new TextEncoder(), context='VOCE/ARTE/ACCOUNTS/v1';
const k=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',encoder.encode(context+':'+users[0].password)), 'AES-GCM',false,['encrypt']);
const iv=crypto.getRandomValues(new Uint8Array(12));
const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(context),tagLength:128},k,encoder.encode(JSON.stringify(users)));
const envelope={version:1,iv:Buffer.from(iv).toString('base64'),ciphertext:Buffer.from(cipher).toString('base64')};
function environment(events){
 return {ART_VAULT_USERS:JSON.stringify(users),ASSETS:{async fetch(r){const u=new URL(r.url); events.push('asset:'+u.pathname);assert.equal(u.origin,'https://voce.life');const p=u.pathname.replace(/^\//,'');if(p.split('/').includes('..')||p.startsWith('art/vault'))throw Error('unexpected private asset');let bytes=await read(p||'index.html');if(!bytes&&!path.extname(p))bytes=await read(p+'.html')||await read(p+'/index.html');return bytes?new Response(r.method==='HEAD'?null:bytes,{headers:{'content-type':p.endsWith('.json')?'application/json':'text/html'}}):new Response('fixture unavailable',{status:404})}},VOCE_CORPUS:{async get(key){events.push('r2:'+key);return key==='art-vault-control/accounts/users.enc.json'?{json:async()=>envelope}:null},async put(){throw Error('No R2 writes in fetch test')}},AI:{run:guard}};
}
const cases=[];
const rpc=(method,params={},id=1,route='/mcp',headers={})=>cases.push({route,method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream',...headers},body:JSON.stringify({jsonrpc:'2.0',method,params,...(id===undefined?{}:{id})})});
for(const route of ['/mcp','/mcp/','/api/mcp','/api/mcp/']){
 rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'fixture',version:'1'}},1,route);
 rpc('tools/list',{},'x',route);rpc('ping',{},0,route);rpc('unknown',{},2,route);
}
rpc('tools/call',{name:'search',arguments:{query:'hybrid CPU GPU QPU'}});
rpc('tools/call',{name:'fetch',arguments:{id:'topic:atlas'}});
rpc('tools/call',{name:'fetch',arguments:{id:'../art/vault'}});
rpc('ping',{},1,'/mcp',{origin:'https://invalid.example'});
cases.push({route:'/mcp',method:'OPTIONS',headers:{origin:'https://chatgpt.com'}});
for(const route of ['/api/v1/compute','/api/v1/intelligence','/api/v1/open-benchmark'])for(const method of ['GET','HEAD','POST'])cases.push({route,method});
for(const route of ['/','/agents','/compute','/intelligence','/health-agent','/applied/post-saas','/announcement-check','/en/legis/help'])cases.push({route,method:'GET'});
const auth=u=>'Basic '+Buffer.from(u.username+':'+u.password).toString('base64');
for(const route of ['/art/vault','/art/vault/credentials.txt','/ART/VAULT/credentials.txt','/art%2Fvault/credentials.txt'])for(const authorization of [undefined,'Basic invalid',auth(users[1]),auth(users[0])]) cases.push({route,method:'GET',headers:authorization?{authorization}:{}});
for(const test of cases){
 const outputs=[];
 for(const worker of [full,lazyWorker]){const events=[],wait=[];const response=await worker.fetch(new Request('https://voce.life'+test.route,{method:test.method,headers:test.headers,body:test.body}),environment(events),{waitUntil:p=>wait.push(p)});const body=await response.text();await Promise.all(wait);outputs.push({status:response.status,headers:[...response.headers],body,events});}
 try{assert.deepEqual(outputs[0],outputs[1])}catch{throw Error('Response or binding regression: '+test.method+' '+test.route)}
 if(test.route==='/art/vault/credentials.txt'&&!test.headers?.authorization) assert.equal(outputs[1].status,401);
 if(test.route.startsWith('/api/v1/')&&test.method==='GET')assert.equal(outputs[1].status,200);
}
console.log('PASS '+cases.length+' differential HTTP cases with actual source/assets; no external network');
for(const worker of [full,lazyWorker]){const pending=[];const env={ASSETS:{fetch:async()=>{throw Error('synthetic scheduled sentinel')}}};await worker.scheduled({},env,{waitUntil:p=>{p.catch(()=>{});pending.push(p)}});assert.equal(pending.length,1);await assert.rejects(pending[0],/synthetic scheduled sentinel/);}
console.log('PASS scheduled handler forwards to original corpus synchronizer (no writes)');
