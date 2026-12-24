import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const [root, multipart, output, toolsDir, ref, expectedTree]=process.argv.slice(2);
const assert=(ok,msg)=>{if(!ok)throw Error('HOLD: '+msg)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const require=createRequire(path.join(toolsDir,'package.json'));
const ignore=require('ignore'), mime=(await import(pathToFileURL(require.resolve('mime')))).default;
const vendor=await import(pathToFileURL(path.join(root,'scripts/argos-release-payload-v2.mjs')));
const cfg=JSON.parse(fs.readFileSync(path.join(root,'wrangler.jsonc'),'utf8'));
assert(cfg.name==='github'&&cfg.main==='art-vault-private-download-entry.js'&&cfg.assets.directory==='.', 'unexpected config');
const configKeys=['$schema','name','main','compatibility_date','version_metadata','assets','ai','d1_databases','r2_buckets','triggers','previews'];
assert(Object.keys(cfg).every(k=>configKeys.includes(k)),'unknown config');
assert(Object.keys(cfg.assets).sort().join(',')==='binding,directory,html_handling,not_found_handling,run_worker_first','unknown assets config');
const metaFile=n=>{const p=path.join(root,n);return fs.existsSync(p)?fs.readFileSync(p,'utf8'):undefined};
const patterns=['/.assetsignore','/_redirects','/_headers',...metaFile('.assetsignore').split('\n')];
const ig=ignore().add(patterns);
const assets=[], seen=new Set();
function walk(dir,rel=''){
 for(const name of fs.readdirSync(dir).sort()){
  const f=path.join(dir,name), p=rel+name, st=fs.lstatSync(f);
  assert(!st.isSymbolicLink(),'symlink in source');
  if(st.isDirectory()){walk(f,p+'/');continue}
  assert(st.isFile(),'non-regular asset');
  if(ig.test(p).ignored)continue;
  assert(!seen.has(p.toLowerCase()),'ambiguous asset path');seen.add(p.toLowerCase());
  assert(st.size<=25*1024*1024,'asset exceeds provider limit');
  const bytes=fs.readFileSync(f);
  let contentType=mime.getType(f);
  if(contentType?.startsWith('text/')&&!contentType.includes('charset'))contentType+='; charset=utf-8';
  assets.push({path:p,contentType:contentType??'application/null',sha256:sha(bytes),base64:bytes.toString('base64')});
 }
}
walk(root);
assets.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
const raw=fs.readFileSync(multipart), end=raw.indexOf('\r\n');assert(end>2&&end<200,'unknown multipart boundary');
const first=raw.subarray(0,end).toString('ascii');assert(/^--[A-Za-z0-9_-]+$/.test(first),'invalid boundary');
const form=await new Response(raw,{headers:{'content-type':'multipart/form-data; boundary='+first.slice(2)}}).formData();
const parts=new Map(), modules=[];
for(const [name,val] of form.entries()){
 assert(!parts.has(name),'duplicate multipart part');parts.set(name,val);
 if(name==='metadata')continue;
 assert(val instanceof Blob,'non-file part');
 const b=Buffer.from(await val.arrayBuffer());
 modules.push({path:name,contentType:val.type,sha256:sha(b),base64:b.toString('base64')});
}
assert(typeof parts.get('metadata')==='string','missing metadata');
const rawMetadata=JSON.parse(parts.get('metadata'));
assert(rawMetadata.main_module===cfg.main&&rawMetadata.compatibility_date===cfg.compatibility_date,'dry-run main or date mismatch');
assert(modules.some(x=>x.path===cfg.main&&x.contentType==='application/javascript+module'),'missing main module');
assert(!rawMetadata.bindings?.some(x=>x.type==='secret_text'&&Object.hasOwn(x,'text')),'unexpected secret text');
modules.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
const manifest=assets.map(a=>({path:'/'+a.path,size:Buffer.from(a.base64,'base64').length,hash:vendor.wranglerAssetHash(Buffer.from(a.base64,'base64'),a.path),sha256:a.sha256,contentType:a.contentType}));
const meta={rawDryRunMetadata:rawMetadata,assetConfig:{html_handling:cfg.assets.html_handling,not_found_handling:cfg.assets.not_found_handling,run_worker_first:cfg.assets.run_worker_first,_headers:metaFile('_headers'),_redirects:metaFile('_redirects')},triggers:cfg.triggers,previews:cfg.previews};
// This schema is deliberately not accepted by the production release verifier.
const obj={schema:'voce-argos-review-components/v1',authorization:false,sourceCommit:ref,sourceTree:expectedTree,toolchain:{wrangler:'4.145.0',ignore:'5.3.1',mime:'4.0.7'},metadata:meta,modules,assets};
const bytes=Buffer.from(JSON.stringify(obj));fs.writeFileSync(output,bytes,{flag:'wx'});
fs.writeFileSync(output+'.manifest.json',JSON.stringify({schema:'voce-argos-review-manifest/v1',authorization:false,sourceCommit:ref,sourceTree:expectedTree,reviewComponentsSha256:sha(bytes),assets:manifest,modules:modules.map(({base64,...m})=>m),metadata:meta},null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({reviewComponentsSha256:sha(bytes),assetCount:assets.length,moduleCount:modules.length,totalBytes:bytes.length,authorization:false}));
