// Source-review candidate: frozen wire bytes, no archive extraction or cloud effects.
import {createHash} from 'node:crypto';
import {extname} from 'node:path';
import {blake3} from './vendor/noble-hashes/src/blake3.ts';
export const sha256=x=>createHash('sha256').update(x).digest('hex');
export const must=x=>{if(!x)throw Error('ARGOS HOLD: invalid or ambiguous protected release')};
export const hex=(x,n)=>typeof x==='string'&&x.length===n&&/^[0-9a-f]+$/.test(x);
export const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===keys.split(',').sort().join(',');
export const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
export const canonical=raw=>{const s=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(raw);const p=JSON.parse(s);must(JSON.stringify(p)===s);return p};
export const releaseFields=['pr','headSha','baseSha','mergeSha','target','environment','action','targetVersionId'];
export function releaseIdentity(x){
 must(exact(x,releaseFields.join(','))&&x.pr===171&&x.target==='github'&&x.environment==='production'&&x.action==='DEPLOY'&&x.targetVersionId===null);
 must([x.headSha,x.baseSha,x.mergeSha].every(s=>hex(s,40)&&!/^0+$/.test(s))&&new Set([x.headSha,x.baseSha,x.mergeSha]).size===3);
 return x;
}
const safePath=p=>typeof p==='string'&&p.length>0&&p.length<=512&&p.split('/').every(s=>/^[A-Za-z0-9._-][A-Za-z0-9._ -]*$/.test(s)&&s!=='.'&&s!=='..'&&!s.endsWith('.')&&!s.endsWith(' ')&&!/^\.(?:git|wrangler|env)(?:$|\.)/i.test(s));
// Wrangler 4.145.0 hashFile uses BLAKE3 over UTF-8 base64+extension, without dot.
export function wranglerAssetHash(bytes,path){
 return Buffer.from(blake3(new TextEncoder().encode(bytes.toString('base64')+extname(path).slice(1)))).toString('hex').slice(0,32);
}
const assetMime=t=>typeof t==='string'&&(/^(?!text\/)[a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*$/.test(t)||/^text\/[a-z0-9][a-z0-9.+-]*; charset=utf-8$/.test(t));
const contentTypes=new Set(['application/javascript+module','application/wasm','application/octet-stream','text/plain']);
function fileRecords(list,kind){
 must(Array.isArray(list)&&list.length>0&&list.length<=20000);
 let previous='',seen=new Set(),directories=new Map(),result=[];
 for(const x of list){
  must(exact(x,'path,contentType,sha256,base64')&&safePath(x.path)&&x.path>previous&&hex(x.sha256,64)&&typeof x.base64==='string');
  const p=x.path.toLowerCase();must(!seen.has(p)&&!directories.has(p));
  if(kind==='asset')must(!['_headers','_redirects','.assetsignore'].includes(p));let parts=p.split('/');
  for(let i=1;i<parts.length;i++){const prefix=parts.slice(0,i).join('/'),spelling=x.path.split('/').slice(0,i).join('/');must(!seen.has(prefix)&&(!directories.has(prefix)||directories.get(prefix)===spelling));directories.set(prefix,spelling)}
  seen.add(p);previous=x.path;
  must(kind==='module'?contentTypes.has(x.contentType):assetMime(x.contentType));
  const bytes=Buffer.from(x.base64,'base64');must(bytes.toString('base64')===x.base64&&bytes.length<=25*1024*1024&&sha256(bytes)===x.sha256);
  result.push({path:x.path,contentType:x.contentType,bytes,sha256:x.sha256});
 }
 return result;
}
export function parseFrozenPayload(bytes,policy){
 must(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=256*1024*1024&&hex(policy.artifact,64)&&sha256(bytes)===policy.artifact);
 const obj=canonical(bytes);must(exact(obj,'schema,release,metadata,modules,assets')&&obj.schema==='voce-argos-wire-payload/v2');
 const identity=releaseIdentity(obj.release);must(releaseFields.every(k=>identity[k]===policy[k]));
 const m=obj.metadata;must(exact(m,'main_module,compatibility_date,compatibility_flags,bindings,assets,keep_bindings')&&hex(policy.metadataSha256,64)&&sha256(JSON.stringify(m))===policy.metadataSha256);
 must(safePath(m.main_module)&&/^\d{4}-\d{2}-\d{2}$/.test(m.compatibility_date)&&Array.isArray(m.compatibility_flags)&&m.compatibility_flags.every(x=>typeof x==='string'&&/^[a-z0-9_]+$/.test(x)));
 must(exact(m.assets,'config')&&m.assets.config&&typeof m.assets.config.run_worker_first==='boolean');
 const cfg=m.assets.config,allowed=['html_handling','not_found_handling','run_worker_first','_headers','_redirects'];
 must(Object.keys(cfg).every(k=>allowed.includes(k))&&allowed.slice(0,3).every(k=>Object.hasOwn(cfg,k)));
 for(const k of ['_headers','_redirects'])if(Object.hasOwn(cfg,k))must(typeof cfg[k]==='string'&&Buffer.byteLength(cfg[k])<=2*1024*1024&&!cfg[k].includes('\0'));
 must(['auto-trailing-slash','force-trailing-slash','drop-trailing-slash','none'].includes(m.assets.config.html_handling)&&['none','404-page','single-page-application'].includes(m.assets.config.not_found_handling));
 must(Array.isArray(m.keep_bindings)&&m.keep_bindings.length<=2&&new Set(m.keep_bindings).size===m.keep_bindings.length&&m.keep_bindings.every(x=>['secret_text','secret_key'].includes(x)));
 must(Array.isArray(m.bindings)&&m.bindings.length>0&&m.bindings.length<=30);
 const bindingKeys={assets:'type,name',ai:'type,name',version_metadata:'type,name',d1:'type,name,id',r2_bucket:'type,name,bucket_name'};
 const names=new Set();for(const b of m.bindings){must(Object.hasOwn(bindingKeys,b?.type)&&exact(b,bindingKeys[b.type])&&typeof b.name==='string'&&/^[A-Z_][A-Z0-9_]*$/.test(b.name)&&!names.has(b.name));names.add(b.name);if(b.type==='d1')must(uuid(b.id));if(b.type==='r2_bucket')must(/^[a-z0-9][a-z0-9-]{1,62}$/.test(b.bucket_name))}
 must(m.bindings.filter(b=>b.type==='assets').length===1);
 const modules=fileRecords(obj.modules,'module'),assets=fileRecords(obj.assets,'asset');
 must(modules.some(f=>f.path===m.main_module&&f.contentType==='application/javascript+module')&&modules.every(f=>f.path!=='metadata'));
 const manifest=Object.create(null),byHash=new Map();
 for(const f of assets){
  // Short BLAKE3 is only the Cloudflare dedup key; integrity stays full SHA-256.
  const hash=wranglerAssetHash(f.bytes,f.path);
  const old=byHash.get(hash);must(!old||(old.sha256===f.sha256&&old.contentType===f.contentType&&old.bytes.equals(f.bytes)));
  byHash.set(hash,f);manifest['/'+f.path]={hash,size:f.bytes.length};
 }
 return {identity,metadata:m,modules,assets,manifest,byHash,digest:policy.artifact};
}
