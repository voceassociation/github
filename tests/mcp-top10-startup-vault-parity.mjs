import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
assert(process.argv[2]&&process.argv[3],'Usage: node startup-vault-parity.mjs BASELINE CANDIDATE');
const {default:baseline}=await import(pathToFileURL(resolve(process.argv[2])).href);
const {default:candidate}=await import(pathToFileURL(resolve(process.argv[3])).href);
globalThis.fetch=()=>{throw Error('External fetch prohibited')};
const synthetic=[{username:'voce-admin',password:'synthetic-owner-00000000000000',dossiers:['one','two']},{username:'artist',password:'synthetic-artist-0000000000000',dossiers:['one']}];
const encoder=new TextEncoder();
const context='VOCE/ARTE/ACCOUNTS/v1';
const seed=JSON.stringify([synthetic[0]]);
const iv=new Uint8Array(12);
const digest=await crypto.subtle.digest('SHA-256',encoder.encode(context+':'+synthetic[0].password));
const key=await crypto.subtle.importKey('raw',digest,'AES-GCM',false,['encrypt']);
const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(context),tagLength:128},key,encoder.encode(JSON.stringify(synthetic)));
const envelope={version:1,iv:Buffer.from(iv).toString('base64'),ciphertext:Buffer.from(ciphertext).toString('base64')};
const auth=(user,password)=>'Basic '+Buffer.from(user+':'+password).toString('base64');
const owner=auth(synthetic[0].username,synthetic[0].password);
const artist=auth(synthetic[1].username,synthetic[1].password);
const wrong=auth(synthetic[1].username,'wrong-password');
function fixture(config={}) {
 const calls=[];
 const env={
  ART_VAULT_USERS:seed,
  ASSETS:{fetch:async r=>{
   const p=new URL(r.url).pathname;
   calls.push(['asset',p]);
   if(p==='/data/mcp-public-index.json')return Response.json({schema:1,records:[{id:'test-one',title:'Agent identity',url:'https://voce.life/archive/test',text:'Synthetic excerpt',keywords:'agent identity',kind:'archive-citation'}]});
   if(p==='/data/voce-index-registry.json')return new Response(null,{status:503});
   return new Response(r.method==='HEAD'?null:'synthetic-public:'+p,{headers:{'content-type':'text/plain'}});
  }},
  VOCE_CORPUS:{get:async k=>{
   calls.push(['r2',k]);
   if(k==='art-vault-control/accounts/users.enc.json')return config.fail?null:{json:async()=>envelope};
   if(k==='art-vault/one/fr.html')return {body:'synthetic-private-file',size:22};
   return null;
  }},
  ART_VAULT_LOGIN_LIMITER:{limit:async args=>{calls.push(['limiter',args.key]);return {success:!config.block}}}
 };
 if(config.fail)env.ART_VAULT_USERS=JSON.stringify([{...synthetic[0],password:'synthetic-different-key-000000000'}]);
 return {env,calls};
}
const mcp=(method,params,headers={})=>({method:'POST',headers:{'content-type':'application/json',accept:'application/json',...headers},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
const c=[
 ['/mcp',mcp('initialize',{protocolVersion:'2025-11-25'}),200],
 ['/mcp/',mcp('ping',{}),200],
 ['/api/mcp',mcp('tools/list',{}),200],
 ['/api/mcp/',mcp('tools/call',{name:'search',arguments:{query:'agent identity'}}),200],
 ['/mcp//',mcp('ping',{}),200],
 ['/api/mcp//',mcp('ping',{}),200],
 ['/mcp',{method:'OPTIONS'},204],
 ['/mcp',mcp('ping',{},{origin:'https://unauthorized.test'}),403],
 ['/mcp',{method:'GET'},405],
 ['/api/v1/compute',{},200],
 ['/api/v1/intelligence',{method:'HEAD'},200],
 ['/api/v1/open-benchmark',{method:'POST'},405],
 ['/announcement-check',{},200],
 ['/announcement-check',{method:'POST'},405],
 ['/applied/post-saas',{},200],
 ['/en/legis/help',{},308],
 ['/legis/help',{},200],
 ['/art/vault',{method:'HEAD'},401],
 ['/art/vault/credentials.txt',{},401],
 ['/art/vault/credentials.txt',{headers:{authorization:wrong}},401],
 ['/art/vault/credentials.txt',{headers:{authorization:artist}},404],
 ['/art/vault/credentials.txt',{method:'HEAD',headers:{authorization:owner}},200],
 ['/art/vault/credentials.txt',{headers:{authorization:owner}},200],
 ['/art/vault/one/fr.html',{headers:{authorization:artist}},200],
 ['/art/vault/two/fr.html',{headers:{authorization:artist}},404],
 ['/art/vault/one/fr.html',{headers:{authorization:artist}},429,{block:true}],
 ['/art/vault/one/fr.html',{headers:{authorization:artist}},503,{fail:true}],
 ['/art/vault/credentials.txt',{method:'POST',headers:{authorization:owner}},405],
];
for(const [path,opts,status,config] of c){
 const {env,calls}=fixture(config);
 const run=async entry=>{
  calls.length=0;
  const r=await entry.fetch(new Request('https://site.example'+path,opts),env,{});
  const body=await r.text();
  return {status:r.status,headers:[...r.headers],body,calls:[...calls]};
 };
 const a=await run(baseline),b=await run(candidate);
 assert.equal(a.status,status,path);
 // Shared ESM module identity implies a reused synthetic vault account cache,
 // so compare wire exactly and ensure no unexpected network accesses.
 assert.deepEqual({...a,calls:[]},{...b,calls:[]},path);
 if(path.includes('vault'))assert.match(a.headers.find(([k])=>k==='cache-control')?.[1]||'',/no-store/);
 if(path.startsWith('/api/mcp')||path.startsWith('/mcp'))assert.ok([...a.calls,...b.calls].every(c=>c[0]==='asset'&&c[1]==='/data/mcp-public-index.json'));
}
for(const worker of [baseline,candidate]){
 const {env,calls}=fixture();
 const jobs=[];
 await worker.scheduled({cron:'synthetic'},env,{waitUntil(p){jobs.push(Promise.resolve(p).catch(e=>e.message))}});
 assert.equal(jobs.length,1);
 assert.match((await jobs[0]),/Asset data\/voce-index-registry.json returned 503/);
 assert.deepEqual(calls,[['asset','/data/voce-index-registry.json']]);
}
console.log('PASS: '+c.length+' HTTP routes/status/header/body parity checks; 2 synthetic scheduled invocations (first registry failure observed via waitUntil); no live network, no production accounts.');

