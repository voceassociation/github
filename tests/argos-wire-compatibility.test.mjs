import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {blake3} from '../scripts/vendor/noble-hashes/src/blake3.ts';
import {sha256,wranglerAssetHash,parseFrozenPayload} from '../scripts/argos-release-payload-v2.mjs';
import {validateWirePreflight,providerSnapshotSha256} from '../scripts/argos-owner-production.mjs';
const vectors=JSON.parse(fs.readFileSync(new URL('../scripts/vendor/noble-hashes/test/vectors/blake3.json',import.meta.url)));
test('upstream 35 unkeyed BLAKE3 known-answer vectors, including multi-chunk inputs',()=>{
 for(const v of vectors.cases){const bytes=Uint8Array.from({length:v.input_len},(_,i)=>i%251);assert.equal(Buffer.from(blake3(bytes)).toString('hex'),v.hash.slice(0,64),'input '+v.input_len)}
});
test('Wrangler hash construction, exact extension case and full SHA256 remain distinct',()=>{
 const b=Buffer.from('abc');const expected=Buffer.from(blake3(new TextEncoder().encode('YWJjhtml'))).toString('hex').slice(0,32);
 assert.equal(wranglerAssetHash(b,'index.html'),expected);
 assert.notEqual(wranglerAssetHash(b,'index.HTML'),expected);
 assert.equal(wranglerAssetHash(Buffer.alloc(0),'empty'),vectors.cases[0].hash.slice(0,32));
 assert.equal(sha256(b),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
const release={pr:171,headSha:'1'.repeat(40),baseSha:'2'.repeat(40),mergeSha:'3'.repeat(40),target:'github',environment:'production',action:'DEPLOY',targetVersionId:null};
const metadata={main_module:'main.js',compatibility_date:'2026-12-01',compatibility_flags:[],bindings:[{type:'assets',name:'ASSETS'}],assets:{config:{html_handling:'none',not_found_handling:'none',run_worker_first:true,_headers:'/*\n  X-Content-Type-Options: nosniff\n'}},keep_bindings:['secret_text','secret_key']};
const rec=(path,content,contentType)=>({path,contentType,sha256:sha256(content),base64:Buffer.from(content).toString('base64')});
function fixture(){return {schema:'voce-argos-wire-payload/v2',release:{...release},metadata:structuredClone(metadata),modules:[rec('main.js','fixture','application/javascript+module')],assets:[rec('index.html','fixture','text/html; charset=utf-8')]}}
function parse(x){const bytes=Buffer.from(JSON.stringify(x));return parseFrozenPayload(bytes,{...release,artifact:sha256(bytes),metadataSha256:sha256(JSON.stringify(x.metadata))})}
test('preserve Wrangler _headers metadata; deny control files as public assets and incorrect MIME forms',()=>{
 let x=fixture();assert.equal(parse(x).metadata.assets.config._headers,metadata.assets.config._headers);
 for(const name of ['_headers','_redirects','.assetsignore']){x=fixture();x.assets=[rec(name,'fixture','text/plain; charset=utf-8')];assert.throws(()=>parse(x))}
 x=fixture();x.assets[0].contentType='text/html';assert.throws(()=>parse(x));
 x=fixture();x.assets[0].contentType='application/null';assert.doesNotThrow(()=>parse(x));
});
test('pre-consumption policy rejects omitted/incorrect manifests, headers, timing and upload budget',()=>{
 const f=parse(fixture()),now=1000000;
 const q={manifestSha256:sha256(JSON.stringify(f.manifest)),mimeManifestSha256:sha256(JSON.stringify(f.assets.map(x=>[x.path,x.contentType]))),headersSha256:sha256(metadata.assets.config._headers),redirectsSha256:null,settingsEvidenceSha256:'a'.repeat(64),settingsSha256:'d'.repeat(64),scriptSettingsSha256:'e'.repeat(64),schedulesSha256:'f'.repeat(64),quotaEvidenceSha256:'b'.repeat(64),timingEvidenceSha256:'c'.repeat(64),checkedAt:now,maxBuckets:1,maxTransferBytes:1000,worstCaseMs:260000};
 // Pure fixture gate, not signature, not production approval and no live call.
 assert.equal(validateWirePreflight(f,{preflight:q},now+300000,now),true);
 for(const mutation of [{manifestSha256:'0'.repeat(64)},{headersSha256:null},{mimeManifestSha256:'0'.repeat(64)},{worstCaseMs:1},{maxTransferBytes:100*1024*1024},{maxBuckets:20},{checkedAt:now+1}]){
  assert.throws(()=>validateWirePreflight(f,{preflight:{...q,...mutation}},now+300000,now));
 }
 assert.throws(()=>validateWirePreflight(f,{preflight:q},now+200000,now));
 assert.throws(()=>validateWirePreflight(f,{},now+300000,now));
});

test('provider snapshot rejects functional configuration drift, ignores only annotation and binding order',()=>{
 const a={annotations:{tag:'old'},bindings:[{name:'B',type:'secret_text'},{name:'A',type:'assets'}],compatibility_date:'2026-09-29'};
 const b={compatibility_date:'2026-09-29',bindings:[...a.bindings].reverse(),annotations:{tag:'new'}};
 assert.equal(providerSnapshotSha256(a,'settings'),providerSnapshotSha256(b,'settings'));
 b.bindings[0]={...b.bindings[0],type:'ai'};assert.notEqual(providerSnapshotSha256(a,'settings'),providerSnapshotSha256(b,'settings'));
 assert.notEqual(providerSnapshotSha256({schedules:[{cron:'* * * * *'}]},'schedules'),providerSnapshotSha256({schedules:[]},'schedules'));
});
