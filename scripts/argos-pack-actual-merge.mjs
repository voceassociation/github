// Offline local candidate assembly only. No keys, tokens, calls, or PASS.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const must=(x,m='incomplete or ambiguous evidence')=>{if(!x)throw Error('HOLD: '+m)};
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===k.split(',').sort().join(',');
const allowed=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(y=>k.includes(y));
const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>Array.isArray(x)?x.map(sorted):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
const same=(x,y)=>JSON.stringify(sorted(x))===JSON.stringify(sorted(y));
const text=b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);
function read(p,limit=256*1024*1024){const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);try{const a=fs.fstatSync(fd);must(a.isFile()&&a.nlink===1&&a.size>0&&a.size<=limit,'invalid evidence file');const b=fs.readFileSync(fd),z=fs.fstatSync(fd);must(b.length===a.size&&a.size===z.size&&a.mtimeMs===z.mtimeMs&&a.ctimeMs===z.ctimeMs,'evidence changed');return b}finally{fs.closeSync(fd)}}
function canonical(b){const s=text(b),o=JSON.parse(s);must(JSON.stringify(o)===s,'noncanonical JSON');return o}
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s)&&!/^0+$/.test(s);
const git=(cwd,...args)=>execFileSync('git',['-C',cwd,...args],{maxBuffer:256*1024*1024});
const gitText=(cwd,...args)=>text(git(cwd,...args)).trim();
function checkedMerge(repo,expectedHead,expectedBase,expectedMerge,pr,validateMerge){
 must(['https://github.com/voceassociation/github','https://github.com/voceassociation/github.git','git@github.com:voceassociation/github.git'].includes(gitText(repo,'remote','get-url','origin')),'unexpected Git origin');
 must(gitText(repo,'status','--porcelain','--untracked-files=all')==='','dirty source checkout');
 const checkout=gitText(repo,'rev-parse','HEAD'),mainTip=gitText(repo,'rev-parse','refs/remotes/origin/main'),parents=gitText(repo,'show','-s','--format=%P','HEAD').split(' ');
 must(expectedMerge===checkout&&expectedMerge===mainTip&&expectedBase!==expectedHead&&expectedBase!==expectedMerge&&expectedHead!==expectedMerge,'not exact reviewed main merge');
 must(pr?.number===171&&pr.merged===true&&pr.state==='closed'&&pr.merge_commit_sha===expectedMerge&&pr.base?.ref==='main'&&pr.base?.repo?.full_name==='voceassociation/github'&&pr.head?.repo?.full_name==='voceassociation/github'&&pr.head.sha===expectedHead&&parents.length===2&&parents[0]===expectedBase&&parents[1]===expectedHead,'PR identity or ordered parents differ');
 if(process.env.GITHUB_ACTIONS==='true')validateMerge({pr,expectedHead,expectedBase,expectedMerge,checkout,mainTip,parents,ref:process.env.GITHUB_REF,event:process.env.GITHUB_EVENT_NAME,repo:process.env.GITHUB_REPOSITORY});
}
// Compare actual archive bytes to Git blob IDs, including every tracked path.
// Gitlinks/symlinks, non-UTF8 paths, and export-ignore omissions stop the pack.
export function verifyArchive(repo,merge,root){
 must(hex(merge,40),'invalid source SHA');
 const tracked=new Map();
 for(const row of text(git(repo,'ls-tree','-r','-z','--full-tree',merge)).split('\0').filter(Boolean)){
  const i=row.indexOf('\t');must(i>0,'malformed ls-tree');const [mode,type,id]=row.slice(0,i).split(' '),name=row.slice(i+1);
  must(type==='blob'&&['100644','100755'].includes(mode)&&hex(id,40)&&name.split('/').every(x=>x&&x!=='.'&&x!=='..')&&!tracked.has(name),'unsupported source entry');
  tracked.set(name,{mode,id});
 }
 const seen=new Set();
 function walk(dir,rel=''){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   const name=rel+entry.name,p=path.join(dir,entry.name),s=fs.lstatSync(p);
   must(!s.isSymbolicLink(),'symlink in archive');
   if(s.isDirectory()){walk(p,name+'/');continue;}
   must(s.isFile()&&s.nlink===1&&tracked.has(name)&&!seen.has(name),'extra or ambiguous archive file');
   const b=fs.readFileSync(p),id=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),orig=tracked.get(name);
   must(id===orig.id&&Boolean(s.mode&0o111)===(orig.mode==='100755'),'archive bytes or executable mode differ');
   seen.add(name);
  }
 }
 must(fs.lstatSync(root).isDirectory()&&!fs.lstatSync(root).isSymbolicLink(),'invalid archive');
 walk(root);must(seen.size===tracked.size,'missing tracked files or export-ignore');
 return {sourceTree:gitText(repo,'rev-parse',merge+'^{tree}'),trackedFiles:seen.size};
}
function configMetadata(repo,merge){
 const cfgRaw=git(repo,'show',merge+':wrangler.jsonc'),cfg=JSON.parse(text(cfgRaw));
 must(exact(cfg,'$schema,name,main,compatibility_date,version_metadata,assets,ai,d1_databases,r2_buckets,triggers,previews')||exact(cfg,'$schema,name,main,compatibility_date,compatibility_flags,version_metadata,assets,ai,d1_databases,r2_buckets,triggers,previews'),'unknown source configuration');
 must(cfg.name==='github'&&cfg.main==='art-vault-private-download-entry.js'&&exact(cfg.assets,'binding,directory,html_handling,not_found_handling,run_worker_first')&&cfg.assets.directory==='.'&&exact(cfg.version_metadata,'binding')&&exact(cfg.ai,'binding'),'unsupported source config');
 must(Array.isArray(cfg.d1_databases)&&Array.isArray(cfg.r2_buckets),'invalid source bindings');
 const bindings=[{type:'assets',name:cfg.assets.binding},{type:'ai',name:cfg.ai.binding},{type:'version_metadata',name:cfg.version_metadata.binding}];
 for(const b of cfg.d1_databases){must(exact(b,'binding,database_name,database_id,migrations_dir'),'unsupported source D1 binding');bindings.push({type:'d1',name:b.binding,id:b.database_id})}
 for(const b of cfg.r2_buckets){must(exact(b,'binding,bucket_name'),'unsupported source R2 binding');bindings.push({type:'r2_bucket',name:b.binding,bucket_name:b.bucket_name})}
 const assetConfig={html_handling:cfg.assets.html_handling,not_found_handling:cfg.assets.not_found_handling,run_worker_first:cfg.assets.run_worker_first};
 const sourcePaths=new Set(text(git(repo,'ls-tree','--name-only','-z',merge)).split('\0').filter(Boolean));
 for(const n of ['_headers','_redirects'])if(sourcePaths.has(n))assetConfig[n]=text(git(repo,'show',merge+':'+n));
 return {cfg,sourceConfigSha256:sha(cfgRaw),bindings,assetConfig};
}
const bindingOrder=x=>[...x].sort((a,b)=>String(a?.name)<String(b?.name)?-1:String(a?.name)>String(b?.name)?1:0);
function checkMetadata(raw,metadata,source){
 const {cfg,bindings,assetConfig}=source;
 must(exact(metadata,'main_module,compatibility_date,compatibility_flags,bindings,assets,keep_bindings')&&metadata.main_module===cfg.main&&metadata.compatibility_date===cfg.compatibility_date&&same(metadata.compatibility_flags,cfg.compatibility_flags??[])&&Array.isArray(metadata.bindings)&&same(bindingOrder(metadata.bindings),bindingOrder(bindings))&&exact(metadata.assets,'config')&&same(metadata.assets.config,assetConfig),'reviewed metadata differs from exact source config');
 must(allowed(raw,['main_module','compatibility_date','compatibility_flags','bindings','assets','keep_bindings'])&&raw.main_module===metadata.main_module&&raw.compatibility_date===metadata.compatibility_date&&Array.isArray(raw.bindings)&&same(bindingOrder(raw.bindings),bindingOrder(metadata.bindings)),'dry-run metadata contains unknown fields or differs');
 if(Object.hasOwn(raw,'compatibility_flags'))must(same(raw.compatibility_flags,metadata.compatibility_flags),'dry-run flags differ');
 if(Object.hasOwn(raw,'assets'))must(exact(raw.assets,'config')&&same(raw.assets.config,metadata.assets.config),'dry-run assets config differs or includes credentials');
 if(Object.hasOwn(raw,'keep_bindings'))must(same(raw.keep_bindings,metadata.keep_bindings),'dry-run keep_bindings differ');
 // No automatic inference of preservation policy: keep_bindings is explicitly
 // required in the independently supplied metadata. The production parser
 // validates supported forms; the signed live publisher policy comes later.
}
async function pack(repo,prPath,head,base,merge,componentsA,componentsB,metadataPath,evidencePath,parityPath,out){
 must([head,base,merge].every(x=>hex(x,40)),'missing exact release SHAs');
 must(![head,base].includes(merge)&&head!==base,'ambiguous release SHAs');
 must(gitText(repo,'status','--porcelain','--untracked-files=all')===''&&gitText(repo,'rev-parse','HEAD')===merge,'untrusted parser checkout');
 const provenance=await import(pathToFileURL(path.join(repo,'scripts/argos-merge-provenance.mjs')));
 const parser=await import(pathToFileURL(path.join(repo,'scripts/argos-release-payload-v2.mjs')));
 const pr=JSON.parse(text(read(prPath,4*1024*1024)));
 checkedMerge(repo,head,base,merge,pr,provenance.validateMerge);
 const sourceTree=gitText(repo,'rev-parse',merge+'^{tree}');
 const aStat=fs.lstatSync(componentsA),bStat=fs.lstatSync(componentsB);
 must(aStat.dev!==bStat.dev||aStat.ino!==bStat.ino,'same physical build evidence');
 const bytes=read(componentsA),other=read(componentsB);
 must(bytes.equals(other),'independent build bytes differ');
 const c=canonical(bytes),mBytes=read(metadataPath,2*1024*1024),m=canonical(mBytes);
 must(exact(c,'schema,authorization,sourceCommit,sourceTree,toolchain,metadata,modules,assets')&&c.schema==='voce-argos-review-components/v1'&&c.authorization===false&&c.sourceCommit===merge&&c.sourceTree===sourceTree&&same(c.toolchain,{wrangler:'4.145.0',ignore:'5.3.1',mime:'4.0.7'}),'wrong source components or toolchain');
 must(exact(c.metadata,'rawDryRunMetadata,assetConfig,triggers,previews'),'invalid inspector metadata');
 const source=configMetadata(repo,merge);
 must(same(c.metadata.assetConfig,source.assetConfig)&&same(c.metadata.triggers,source.cfg.triggers)&&same(c.metadata.previews,source.cfg.previews),'review components source settings differ');
 checkMetadata(c.metadata.rawDryRunMetadata,m,source);
 const release={pr:171,headSha:head,baseSha:base,mergeSha:merge,target:'github',environment:'production',action:'DEPLOY',targetVersionId:null};
 const packed=Buffer.from(JSON.stringify({schema:'voce-argos-wire-payload/v2',release,metadata:m,modules:c.modules,assets:c.assets}));
 const digest=sha(packed);
 const frozen=parser.parseFrozenPayload(packed,{...release,artifact:digest,metadataSha256:sha(mBytes)});
 const manifestSha256=sha(JSON.stringify(frozen.manifest)),mimeManifestSha256=sha(JSON.stringify(frozen.assets.map(f=>[f.path,f.contentType])));
 const parityBytes=read(parityPath,2*1024*1024);
 const parity=canonical(parityBytes);
 must(same(parity,{schema:'argos-wire-provider-parity-v1',authorization:false,sourceCommit:merge,sourceTree,upstreamCommit:'89061a40fb20157acf6c947034a74ece357992f0',manifestSha256,mimeManifestSha256,reviewComponentsSha256:sha(bytes)}),'provider parity evidence differs');
 must(frozen.assets.length<=20000&&frozen.modules.reduce((n,f)=>n+f.bytes.length,0)+Buffer.byteLength(JSON.stringify(m))<=3*1024*1024,'conservative local quota bounds exceeded');
 const reviewed=canonical(read(evidencePath,2*1024*1024));
 const required={schema:'argos-wire-independent-input-v1',authorization:false,sourceCommit:merge,sourceTree,sourceConfigSha256:source.sourceConfigSha256,reviewComponentsSha256:sha(bytes),metadataSha256:sha(mBytes),manifestSha256,mimeManifestSha256,headersSha256:Object.hasOwn(source.assetConfig,'_headers')?sha(source.assetConfig._headers):null,redirectsSha256:Object.hasOwn(source.assetConfig,'_redirects')?sha(source.assetConfig._redirects):null,assetParityEvidenceSha256:sha(parityBytes),metadataReviewEvidenceSha256:reviewed.metadataReviewEvidenceSha256};
 must(hex(reviewed.assetParityEvidenceSha256,64)&&hex(reviewed.metadataReviewEvidenceSha256,64)&&same(reviewed,required),'independent review input missing or mismatched');
 // This is still a build artifact, not cryptographic attestation; the
 // reviewer authenticates evidence and signs the separate policy afterwards.
 checkedMerge(repo,head,base,merge,pr,provenance.validateMerge);
 const fd=fs.openSync(out,'wx',0o600);try{fs.writeFileSync(fd,packed);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 console.log(JSON.stringify({authorization:false,artifactSha256:digest,metadataSha256:sha(mBytes),manifestSha256,mimeManifestSha256,sourceTree,bytes:packed.length,assets:frozen.assets.length,modules:frozen.modules.length}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{if(process.argv[2]==='verify-archive'&&process.argv.length===6){console.log(JSON.stringify(verifyArchive(path.resolve(process.argv[3]),process.argv[4],path.resolve(process.argv[5]))))}
 else{must(process.argv.length===13,'expected repo pr.json head base merge componentsA componentsB metadata evidence parity out');const [repo,...args]=process.argv.slice(2);await pack(path.resolve(repo),...args)}
 }catch(e){console.error('HOLD: offline pack failed; reconcile evidence independently');process.exitCode=1}
}
