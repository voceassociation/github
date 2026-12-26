// Offline packaging only. The curated asset set must be independently proven
// to match the exact dry-run publish inventory (not a checkout of the whole repo).
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {canonical,exact,must,sha256,releaseIdentity,parseFrozenPayload} from './argos-release-payload-v2.mjs';
function enumerate(root){
 must(fs.lstatSync(root).isDirectory()&&!fs.lstatSync(root).isSymbolicLink());const result=[];
 function scan(dir,rel=''){
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
   const file=path.join(dir,e.name),name=rel+e.name,s=fs.lstatSync(file);
   must(!s.isSymbolicLink());if(s.isDirectory()){scan(file,name+'/');continue}
   must(s.isFile()&&s.nlink===1);result.push(name);
  }
 }
 scan(root);return result.sort();
}
function readStable(root,rel){
 must(rel.split('/').every(x=>x&&x!=='.'&&x!=='..'&&!x.includes('\\')));
 const target=path.join(root,...rel.split('/'));const fd=fs.openSync(target,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
 try{const a=fs.fstatSync(fd);must(a.isFile()&&a.nlink===1&&a.size<=25*1024*1024);const b=fs.readFileSync(fd),z=fs.fstatSync(fd);must(b.length===a.size&&a.size===z.size&&a.mtimeMs===z.mtimeMs&&a.ctimeMs===z.ctimeMs);return b}finally{fs.closeSync(fd)}
}
function records(root,inventory){
 must(Array.isArray(inventory));const all=enumerate(root);
 must(all.length===inventory.length&&inventory.every((f,i)=>exact(f,'path,contentType')&&f.path===all[i]));
 return inventory.map(f=>{const b=readStable(root,f.path);return {...f,sha256:sha256(b),base64:b.toString('base64')}});
}
export function freezeWirePayload({release,metadata,inventory,moduleDir,assetDir}){
 releaseIdentity(release);must(exact(inventory,'modules,assets'));
 const bytes=Buffer.from(JSON.stringify({schema:'voce-argos-wire-payload/v2',release,metadata,modules:records(moduleDir,inventory.modules),assets:records(assetDir,inventory.assets)}));
 const digest=sha256(bytes);parseFrozenPayload(bytes,{...release,artifact:digest,metadataSha256:sha256(JSON.stringify(metadata))});return {bytes,digest};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  must(process.argv.length===8);const [release,metadata,inventory,moduleDir,assetDir,out]=process.argv.slice(2);
  const artifact=freezeWirePayload({release:canonical(fs.readFileSync(release)),metadata:canonical(fs.readFileSync(metadata)),inventory:canonical(fs.readFileSync(inventory)),moduleDir,assetDir});
  fs.writeFileSync(out,artifact.bytes,{flag:'wx',mode:0o600});console.log(JSON.stringify({artifactSha256:artifact.digest,bytes:artifact.bytes.length,authorization:false}));
 }catch{console.error('HOLD: incomplete or ambiguous frozen payload');process.exitCode=1}
}
