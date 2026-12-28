// Research-only cold module import trial. No network, no Worker upload, no secrets.
// node tests/mcp-top10-startup-experiment.mjs [source-root] [pairs=30]
// A new Node process per arm approximates ESM evaluation, NOT a Cloudflare isolate.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,copyFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';

const entry='art-vault-private-download-entry.js';
const deps=[entry,'voce-platform-public.mjs','voce-public-mcp.mjs','voce-search-vocabulary.mjs',
 'art-vault-accounts-entry.js','worker.js','art-vault-worker.js','legis-worker.js','legis-core.js',
 'public-page-cache.js','atlas-editorial.js','reader-context.js','reader-context-data.js'];
const mcpLine="    if (/^\\/(?:api\\/)?mcp\\/?$/.test(url.pathname)) return handlePublicMcp(request, {ASSETS:env.ASSETS});";
const platformLines="    const platformResponse = await publicPlatform(request, env.ASSETS);\n    if (platformResponse) return platformResponse;";
function replaceExact(s,from,to){
 assert.equal(s.split(from).length,2,'Expected one exact source match: '+from.slice(0,72));
 return s.replace(from,to);
}
function routeFirst(s){return replaceExact(s,platformLines+'\n'+mcpLine,mcpLine+'\n'+platformLines);}
function lazy(s){
 let c=routeFirst(s);
 c=replaceExact(c,"import vault, {privateAccounts} from './art-vault-accounts-entry.js';\n","");
 c=replaceExact(c," ...vault,\n","");
 c=replaceExact(c,platformLines,platformLines+"\n    const {default:vault,privateAccounts}=await import('./art-vault-accounts-entry.js');");
 return replaceExact(c,"  }\n};","  },\n  async scheduled(controller, env, ctx) {\n    const {default:vault}=await import('./art-vault-accounts-entry.js');\n    return vault.scheduled(controller, env, ctx);\n  }\n};");
}
function request(path='/mcp', method='POST', payload={jsonrpc:'2.0',id:17,method:'initialize',params:{protocolVersion:'2025-11-25'}}, extra={}){
 return new Request('https://voce.life'+path,{method,headers:{'content-type':'application/json',accept:'application/json',...extra},...(method==='POST'&&payload!==null?{body:JSON.stringify(payload)}:{})});
}
function envForTest(){return {ASSETS:{fetch:async req=>new Response('synthetic asset',{headers:{'content-type':'text/plain'}})}}}
async function capture(mod,make,env=envForTest()){
 const res=await mod.fetch(make(),env,{});
 return {status:res.status,headers:[...res.headers],body:await res.text()};
}
if(process.argv[2]==='--child'){
 const t=performance.now();
 const {default:mod}=await import(pathToFileURL(process.argv[3]).href);
 const importMs=performance.now()-t;
 let reads=0;
 const t2=performance.now();
 const result=await capture(mod,()=>request(),{ASSETS:{fetch(){reads++;throw Error('Discovery touched assets')}}});
 assert.equal(result.status,200);assert.equal(JSON.parse(result.body).id,17);assert.equal(reads,0);
 console.log(JSON.stringify({importMs,firstRpcMs:performance.now()-t2,totalMs:performance.now()-t}));
}else{
 const sourceRoot=resolve(process.argv[2]||fileURLToPath(new URL('..',import.meta.url)));
 const pairs=Number(process.argv[3]||30);assert(Number.isInteger(pairs)&&pairs>=10&&pairs<=100);
 const folder=await mkdtemp(join(tmpdir(),'voce-mcp-startup-'));
 try{
  const src=await readFile(join(sourceRoot,entry),'utf8');
  for(const file of deps)await copyFile(join(sourceRoot,file),join(folder,file));
  await writeFile(join(folder,'package.json'),'{"type":"module"}');
  const variants={baseline:entry,routeFirst:'route-first.mjs',lazy:'lazy-vault.mjs'};
  await writeFile(join(folder,variants.routeFirst),routeFirst(src));
  await writeFile(join(folder,variants.lazy),lazy(src));
  const mods={};for(const [key,name] of Object.entries(variants))mods[key]=(await import(pathToFileURL(join(folder,name)).href)).default;
  for(const m of Object.values(mods))assert.deepEqual(Object.keys(m).sort(),['fetch','scheduled']);
  const calls=[
   ()=>request(),()=>request('/api/mcp'),()=>request('/mcp/'),()=>request('/api/mcp/'),
   ()=>request('/mcp','POST',{jsonrpc:'2.0',id:0,method:'tools/list',params:{}}),
   ()=>request('/mcp','POST',{jsonrpc:'2.0',id:'a\"b',method:'ping',params:{}},{origin:'https://chatgpt.com'}),
   ()=>request('/mcp','POST',{jsonrpc:'2.0',id:2,method:'ping',params:{}},{origin:'https://invalid.example'}),
   ()=>request('/mcp','POST',{jsonrpc:'2.0',method:'notifications/initialized'}),
   ()=>request('/mcp','POST',{jsonrpc:'2.0',id:null,method:'ping'}),
   ()=>request('/mcp','GET'),()=>request('/mcp','OPTIONS',null,{origin:'https://claude.ai'}),
   ()=>request('/api/v1/compute','GET'),()=>request('/api/v1/intelligence','HEAD'),()=>request('/api/v1/open-benchmark','POST'),
   ()=>request('/robots.txt','GET'),()=>request('/mcp-extra','GET'),
   ()=>request('/art/vault','GET'),()=>request('/art/vault/credentials.txt','GET'),
   ()=>request('/art/vault/credentials.txt','HEAD'),()=>request('/art/vault/credentials.txt','POST')
  ];
  const expected=[];for(const call of calls)expected.push(await capture(mods.baseline,call));
  for(const key of ['routeFirst','lazy']){
   for(let i=0;i<calls.length;i++)assert.deepEqual(await capture(mods[key],calls[i]),expected[i],key+' case '+i);
  }
  // Fail-closed fixture, no real account credentials, no R2 or network calls.
  for(const i of [16,17,18,19])assert.equal(expected[i].status,503);
  // Confirm the original cron's waitUntil receives a promise from the same delegate.
  for(const [name,mod] of Object.entries(mods)){
   let calls=0;const pending=[];
   await mod.scheduled({}, {ASSETS:{fetch:async()=>{calls++;throw Error('synthetic cron stop')}}},{waitUntil(p){pending.push(p)}});
   assert.equal(pending.length,1,name);await assert.rejects(pending[0],/synthetic cron stop/);assert.equal(calls,1,name);
  }
  // Separate process: realistic synthetic encrypted-account/authentication parity.
  const vault=spawnSync(process.execPath,[fileURLToPath(new URL('./mcp-top10-startup-vault-parity.mjs',import.meta.url)),join(folder,variants.baseline),join(folder,variants.lazy)],{encoding:'utf8',timeout:10000});
  if(vault.status!==0)throw Error(vault.stderr||String(vault.error));
  console.log(vault.stdout.trim());
  const stats={baseline:[],routeFirst:[],lazy:[]};
  const keys=Object.keys(variants);
  for(let i=0;i<pairs;i++){
   for(const key of [...keys.slice(i%3),...keys.slice(0,i%3)]){
    const p=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--child',join(folder,variants[key])],{encoding:'utf8',timeout:10000});
    if(p.status!==0)throw Error(p.stderr||String(p.error));
    stats[key].push(JSON.parse(p.stdout));
   }
  }
  const report={};
  for(const [key,rows] of Object.entries(stats)){report[key]={n:rows.length};for(const metric of ['importMs','firstRpcMs','totalMs']){const a=rows.map(x=>x[metric]).sort((x,y)=>x-y);report[key][metric]={p50:a[Math.ceil(.5*a.length)-1],p95:a[Math.ceil(.95*a.length)-1]}}}
  console.log(JSON.stringify({scope:'Node ESM process import and first real local initialize; NOT workerd or network',node:process.version,routeComparisons:calls.length*2,scheduledVariants:3,report},null,2));
 }finally{await rm(folder,{recursive:true,force:true})}
}

