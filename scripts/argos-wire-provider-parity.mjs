// Offline parity calculation, independently enumerating the locked source
// with the pinned workers-sdk buildAssetManifest + getContentType rules.
// No Cloudflare or other API calls. This is technical evidence, not approval.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const [source,toolchain,components,output,merge,tree]=process.argv.slice(2);
const must=x=>{if(!x)throw Error('HOLD: provider inventory mismatch')};
const sha=x=>createHash('sha256').update(x).digest('hex');
const order=(a,b)=>a.path<b.path?-1:a.path>b.path?1:0;
must(process.argv.length===8&&/^[a-f0-9]{40}$/.test(merge)&&/^[a-f0-9]{40}$/.test(tree));
const root=path.resolve(source),require=createRequire(path.join(path.resolve(toolchain),'package.json'));
const ignore=require('ignore'),mime=(await import(pathToFileURL(require.resolve('mime')))).default;
const parser=await import(pathToFileURL(path.join(root,'scripts/argos-release-payload-v2.mjs')));
const input=fs.readFileSync(components),c=JSON.parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(input));
must(c.schema==='voce-argos-review-components/v1'&&c.authorization===false&&c.sourceCommit===merge&&c.sourceTree===tree);
const ignoreFile=path.join(root,'.assetsignore'),ignoreText=fs.readFileSync(ignoreFile,'utf8');
const tested=ignore().add(['/.assetsignore','/_redirects','/_headers',...ignoreText.split('\n')]);
const entries=[];
for(const rel of fs.readdirSync(root,{recursive:true})){
 must(!path.isAbsolute(rel));const f=path.join(root,rel),st=fs.lstatSync(f);must(!st.isSymbolicLink());
 const normalized=rel.split(path.sep).join('/');
 if(tested.test(normalized).ignored||st.isDirectory())continue;
 must(st.isFile()&&st.nlink===1&&st.size<=25*1024*1024);
 const bytes=fs.readFileSync(f);must(bytes.length===st.size);
 let contentType=mime.getType(f);if(contentType?.startsWith('text/')&&!contentType.includes('charset'))contentType+='; charset=utf-8';
 entries.push({path:normalized,size:bytes.length,hash:parser.wranglerAssetHash(bytes,normalized),contentType:contentType??'application/null',sha256:sha(bytes),base64:bytes.toString('base64')});
}
entries.sort(order);
must(entries.length===c.assets.length&&entries.every((x,i)=>['path','contentType','sha256','base64'].every(k=>x[k]===c.assets[i][k])));
const manifest=Object.fromEntries(entries.map(x=>['/'+x.path,{hash:x.hash,size:x.size}]));
const evidence={schema:'argos-wire-provider-parity-v1',authorization:false,sourceCommit:merge,sourceTree:tree,upstreamCommit:'89061a40fb20157acf6c947034a74ece357992f0',manifestSha256:sha(JSON.stringify(manifest)),mimeManifestSha256:sha(JSON.stringify(entries.map(x=>[x.path,x.contentType]))),reviewComponentsSha256:sha(input)};
fs.writeFileSync(output,JSON.stringify(evidence),{flag:'wx',mode:0o600});
