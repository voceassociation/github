// Read-only operational DNSSEC check for the exact public VOCE domain.
// Does not request DNSKEY records, disclose DS digests, use credentials, or modify DNS.
// A resolver's AD flag is its authenticated-data verdict, not local signature validation.
import assert from 'node:assert/strict';
import {isIP} from 'node:net';
const DOMAIN='voce.life';
const RESOLVERS=[
 {name:'Google Public DNS',url:'https://dns.google/resolve'},
 {name:'Cloudflare 1.1.1.1',url:'https://cloudflare-dns.com/dns-query'}
];
const normalizeName=value=>String(value??'').toLowerCase().replace(/\.$/,'');
const expectedQuestion=(body,type)=>Array.isArray(body.Question)&&body.Question.length===1&&normalizeName(body.Question[0]?.name)===DOMAIN&&body.Question[0]?.type===type;
function checkResponse(body,type){
 if(!body||typeof body!=='object'||body.Status!==0||body.TC!==false||body.CD!==false||!expectedQuestion(body,type)||typeof body.AD!=='boolean')throw Error('Unusable DNS response (status, question, truncation or validation flags)');
 if(body.Answer!==undefined&&!Array.isArray(body.Answer))throw Error('Invalid answer records');
 return body;
}
function records(body,type){
 return (body.Answer||[]).filter(x=>x&&normalizeName(x.name)===DOMAIN&&x.type===type);
}
function normalizeDS(value){
 const parts=String(value??'').trim().split(/\s+/);
 if(parts.length!==4||parts.slice(0,3).some(x=>!/^\d+$/.test(x)))throw Error('Malformed DS record');
 const [tag,alg,dtype]=parts.slice(0,3).map(Number),digest=parts[3].toUpperCase();
 if(!Number.isInteger(tag)||tag<0||tag>65535||!Number.isInteger(alg)||alg<0||alg>255||!Number.isInteger(dtype)||dtype<0||dtype>255||!/^([0-9A-F]{2})+$/.test(digest))throw Error('Malformed DS record');
 const lengths={1:40,2:64,4:96};
 if(lengths[dtype]&&digest.length!==lengths[dtype])throw Error('DS digest length mismatch');
 return [tag,alg,dtype,digest].join(' ');
}
function evaluate(dsBody,aBody){
 const ds=checkResponse(dsBody,43),a=checkResponse(aBody,1);
 const published=[...new Set(records(ds,43).map(x=>normalizeDS(x.data)))].sort();
 const addresses=records(a,1);
 if(!addresses.length||addresses.some(x=>isIP(String(x.data))!==4))throw Error('No usable apex IPv4 answer');
 return {published,dsAD:ds.AD,aAD:a.AD,addressCount:addresses.length};
}
function verdict(results){
 if(results.length!==RESOLVERS.length||results.some(x=>x.error))return 'CHECK_FAILED';
 if(results.some(x=>x.published.length===0)){
   return results.some(x=>x.published.length>0)?'PROPAGATING':'DS_NOT_VISIBLE';
 }
 if(JSON.stringify(results[0].published)!==JSON.stringify(results[1].published))return 'INCONSISTENT_DS';
 if(results.some(x=>!x.dsAD||!x.aAD))return 'CHAIN_NOT_VALIDATED';
 return 'VALIDATED';
}
async function query(resolver,type){
 const url=new URL(resolver.url);
 url.searchParams.set('name',DOMAIN);url.searchParams.set('type',type===43?'DS':'A');
 // Request DNSSEC data without turning off checking. Never request DNSKEY.
 url.searchParams.set('do','true');url.searchParams.set('cd','false');
 const res=await fetch(url,{headers:{accept:'application/dns-json'},redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error('Resolver HTTP '+res.status);
 return res.json();
}
async function observe(resolver){
 try{
  const [ds,a]=await Promise.all([query(resolver,43),query(resolver,1)]);
  return {resolver:resolver.name,...evaluate(ds,a)};
 }catch(e){return {resolver:resolver.name,error:String(e?.message||'DNS probe failed')};}
}
function selfTest(){
 const answer=(type,AD,values=[],extra={})=>({Status:0,TC:false,CD:false,AD,Question:[{name:DOMAIN+'.',type}],Answer:values.map(data=>({name:DOMAIN+'.',type,data})),...extra});
 const fakeDS='2371 13 2 '+'AB'.repeat(32),otherDS='2372 13 2 '+'CD'.repeat(32);
 const valid=evaluate(answer(43,true,[fakeDS]),answer(1,true,['192.0.2.10']));
 const missing=evaluate(answer(43,true),answer(1,false,['192.0.2.10']));
 const notValidated=evaluate(answer(43,true,[fakeDS]),answer(1,false,['192.0.2.10']));
 const different=evaluate(answer(43,true,[otherDS]),answer(1,true,['192.0.2.10']));
 assert.equal(verdict([valid,valid]),'VALIDATED');
 assert.equal(verdict([missing,missing]),'DS_NOT_VISIBLE');
 assert.equal(verdict([valid,missing]),'PROPAGATING');
 assert.equal(verdict([valid,different]),'INCONSISTENT_DS');
 assert.equal(verdict([valid,notValidated]),'CHAIN_NOT_VALIDATED');
 assert.equal(verdict([valid,{error:'timeout'}]),'CHECK_FAILED');
 assert.equal(verdict([valid]),'CHECK_FAILED');
 assert.throws(()=>evaluate(answer(43,true,[fakeDS],{TC:true}),answer(1,true,['192.0.2.10'])));
 assert.throws(()=>evaluate(answer(43,true,[fakeDS],{CD:true}),answer(1,true,['192.0.2.10'])));
 assert.throws(()=>evaluate(answer(43,true,[fakeDS],{Question:[{name:'other.example.',type:43}]}),answer(1,true,['192.0.2.10'])));
 assert.throws(()=>evaluate(answer(43,true,['2371 13 2 ab']),answer(1,true,['192.0.2.10'])));
 assert.throws(()=>evaluate(answer(43,true,[fakeDS]),answer(1,true,[],{Status:2})));
 assert.throws(()=>evaluate(answer(43,true,[fakeDS]),answer(1,true,['not-an-ip'])));
 assert.throws(()=>evaluate(answer(43,true,[fakeDS]),answer(1,true)));
 const multiple=evaluate(answer(43,true,[otherDS,fakeDS,fakeDS]),answer(1,true,['192.0.2.10']));
 const reordered=evaluate(answer(43,true,[fakeDS,otherDS]),answer(1,true,['192.0.2.10']));
 assert.equal(verdict([multiple,reordered]),'VALIDATED');
 console.log('PASS DNSSEC decision fixtures: validated, absent, partial propagation, inconsistent DS, unvalidated chain, resolver failure, malformed DS, bad question, truncated/unverified responses, no apex address and RRset deduplication.');
}
if(process.argv.includes('--self-test'))selfTest();
else{
 const result=await Promise.all(RESOLVERS.map(observe));
 const status=verdict(result);
 // Only emit the minimum public metadata and result, not raw DS/digests/signatures.
 const evidence={domain:DOMAIN,checkedAt:new Date().toISOString(),status,resolvers:result.map(x=>x.error?{resolver:x.resolver,error:x.error}:{resolver:x.resolver,dsRecords:x.published.length,dsAD:x.dsAD,aAD:x.aAD,addressCount:x.addressCount})};
 console.log(JSON.stringify(evidence,null,2));
 if(status!=='VALIDATED')process.exitCode=status==='DS_NOT_VISIBLE'||status==='PROPAGATING'?2:1;
}
