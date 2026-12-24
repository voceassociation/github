import assert from 'node:assert/strict';
const results=[];
for(const [provider,base] of [['Google','https://dns.google/resolve'],['Cloudflare','https://cloudflare-dns.com/dns-query']]){
 for(const type of ['DS','DNSKEY','A']){
  try{
   const u=new URL(base);u.searchParams.set('name','voce.life');u.searchParams.set('type',type);u.searchParams.set('do','1');u.searchParams.set('cd','0');
   const r=await fetch(u,{headers:{accept:'application/dns-json'},signal:AbortSignal.timeout(10000),redirect:'error'});
   assert.ok(r.ok);const j=await r.json();
   const expected={DS:43,DNSKEY:48,A:1}[type];
   results.push({provider,type,status:j.Status,authenticated:j.AD===true,recordCount:(j.Answer||[]).filter(x=>x.type===expected).length});
  }catch(e){results.push({provider,type,error:String(e.message)})}
 }
}
const validated=results.length===6&&results.every(x=>x.status===0&&x.authenticated&&x.recordCount>0);
console.log(JSON.stringify({observedAt:new Date().toISOString(),domain:'voce.life',validated,results,scope:'Two validating public resolvers; not a full authoritative DNS audit'},null,2));
if(!validated)process.exitCode=1;
