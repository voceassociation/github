import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {sha256,parseFrozenPayload} from '../scripts/argos-release-payload-v2.mjs';
import {freezeWirePayload} from '../scripts/argos-freeze-wire-payload.mjs';
import {authenticateProduction,executeOwnerProduction} from '../scripts/argos-owner-production.mjs';
const release={pr:171,headSha:'1'.repeat(40),baseSha:'2'.repeat(40),mergeSha:'3'.repeat(40),target:'github',environment:'production',action:'DEPLOY',targetVersionId:null};
const metadata={main_module:'main.js',compatibility_date:'2026-12-01',compatibility_flags:[],bindings:[{type:'assets',name:'ASSETS'}],assets:{config:{html_handling:'none',not_found_handling:'none',run_worker_first:true}},keep_bindings:[]};
const file=(path,content,contentType='text/plain; charset=utf-8')=>({path,contentType,sha256:sha256(content),base64:Buffer.from(content).toString('base64')});
const fixture=()=>({schema:'voce-argos-wire-payload/v2',release:{...release},metadata:structuredClone(metadata),modules:[file('main.js','fixture','application/javascript+module')],assets:[file('index.html','fixture','text/html; charset=utf-8')]});
function check(obj,policyOverrides={}){
 const bytes=Buffer.from(JSON.stringify(obj));return parseFrozenPayload(bytes,{...release,artifact:sha256(bytes),metadataSha256:sha256(JSON.stringify(metadata)),...policyOverrides});
}
test('fixture full bytes accepted by payload parser only; not a release approval',()=>{const x=check(fixture());assert.equal(x.assets.length,1);assert.equal(x.modules.length,1)});
test('wrong digest, wrong target, stale identity, partial shape rejected',()=>{
 assert.throws(()=>check(fixture(),{artifact:'0'.repeat(64)}));
 for(const [k,v] of [['pr',174],['headSha','4'.repeat(40)],['target','voce-agent-federation'],['environment','local-test']]){const x=fixture();x.release[k]=v;assert.throws(()=>check(x))}
 const x=fixture();delete x.assets;assert.throws(()=>check(x));
});
test('unapproved configuration and binding types rejected even with new metadata digest',()=>{
 for(const change of [m=>m.routes=['example.invalid'],m=>m.assets.jwt='unknown',m=>m.bindings.push({type:'service',name:'ESCAPE',service:'anything'})]){
  const x=fixture();change(x.metadata);assert.throws(()=>check(x,{metadataSha256:sha256(JSON.stringify(x.metadata))}));
 }
});
test('path traversal, case collisions, file-directory conflicts, invalid base64 rejected',()=>{
 for(const assets of [[file('../x','x')],[file('A','x'),file('a','y')],[file('A/x','x'),file('a/y','y')],[file('a','x'),file('a/b','y')],[file('a','x'),file('a','y')],[{...file('a','x'),base64:'eA'}]]){const x=fixture();x.assets=assets;assert.throws(()=>check(x))}
});
test('two isolated fixture packaging runs yield identical bytes; extra files rejected',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'argos-local-wire-fixture-'));
 try{
  const make=n=>{const root=path.join(tmp,n),moduleDir=path.join(root,'modules'),assetDir=path.join(root,'assets');fs.mkdirSync(moduleDir,{recursive:true});fs.mkdirSync(assetDir);fs.writeFileSync(path.join(moduleDir,'main.js'),'fixture');fs.writeFileSync(path.join(assetDir,'index.html'),'fixture');return {release,metadata,inventory:{modules:[{path:'main.js',contentType:'application/javascript+module'}],assets:[{path:'index.html',contentType:'text/html; charset=utf-8'}]},moduleDir,assetDir}};
  const a=make('first'),b=make('second');const f=freezeWirePayload(a),g=freezeWirePayload(b);assert.deepEqual(f.bytes,g.bytes);assert.equal(f.digest,g.digest);
  fs.writeFileSync(path.join(b.assetDir,'extra'),'unexpected');assert.throws(()=>freezeWirePayload(b));
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
test('missing independent policy and missing owner OK cannot authorize; shared host rejects before network',async()=>{
 assert.throws(()=>authenticateProduction({pins:{},artifact:Buffer.from('fixture')}));
 const prev=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('network forbidden in test')};
 try{if(process.platform!=='darwin'){assert.equal((await executeOwnerProduction()).ok,false);assert.equal(calls,0)}}finally{globalThis.fetch=prev}
});
