// Publisher-only adapter. No credentials or live calls by import.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const must=x=>{if(!x)throw Error('ARGOS HOLD: invalid queue or custody state')};
const enc=new TextEncoder(),MAX=48000;
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,k)=>object(x)&&Object.keys(x).sort().join(',')===k.split(',').sort().join(',');
const lease=x=>typeof x==='string'&&x.length>0&&x.length<=1024&&/^[!-~]+$/.test(x);
const envelope=e=>exact(e,'payload,signature')&&typeof e.payload==='string'&&typeof e.signature==='string'&&/^[A-Za-z0-9_-]{86}$/.test(e.signature)&&enc.encode(JSON.stringify(e)).length<=MAX;
export function decodeCloudflareReceipt(m){
 must(object(m)&&lease(m.lease_id)&&object(m.metadata)&&Object.hasOwn(m.metadata,'CF-Content-Type')&&m.metadata['CF-Content-Type']==='json'&&typeof m.body==='string');
 let raw=m.body;must(enc.encode(raw).length<=100000);
 if(!raw.startsWith('{')){
  must(raw.length<=4*Math.ceil(MAX/3)&&/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(raw));
  const bytes=Buffer.from(raw,'base64');must(bytes.toString('base64')===raw&&bytes.length<=MAX);
  raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
 }
 must(enc.encode(raw).length<=MAX);const parsed=JSON.parse(raw);must(envelope(parsed)&&JSON.stringify(parsed)===raw);
 return {lease:m.lease_id,envelope:parsed};
}
export function ownerTransportJournal({custodyConfirmed=false}={}){
 must(custodyConfirmed===true&&typeof process.getuid==='function');
 const home=fs.realpathSync(os.homedir());must(!/^\/(workspace|mnt|tmp|var\/tmp)(\/|$)/.test(home)&&!home.includes('/shared/'));
 const dir=path.join(home,'.argos-publisher-request-v1'),st=fs.lstatSync(dir);
 must(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===process.getuid()&&(st.mode&0o777)===0o700);
 const syncDir=()=>{const dfd=fs.openSync(dir,'r');try{fs.fsyncSync(dfd)}finally{fs.closeSync(dfd)}};
 // No fallback if directory fsync unsupported (including Mac); fail before push.
 syncDir();
 const persist=(kind,{id,raw,lease:leaseId,expires})=>{
  must(/^[a-f0-9]{64}$/.test(id)&&typeof raw==='string'&&enc.encode(raw).length<=MAX);
  const e=JSON.parse(raw);must(envelope(e)&&JSON.stringify(e)===raw&&JSON.parse(e.payload).id===id);
  must(kind==='request'||lease(leaseId));if(kind!=='ack')must(Date.now()<expires);
  const name=path.join(dir,'transport-'+kind+'-'+id+'.json');
  const fd=fs.openSync(name,'wx',0o600);
  try{fs.writeFileSync(fd,JSON.stringify({kind,id,raw,lease:leaseId??null,expires})+'\n','utf8');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  syncDir();return true;
 };
 return {persistRequest:r=>persist('request',r),persistReceipt:r=>persist('receipt-before-ack',r),persistAck:r=>persist('ack-confirmed',r)};
}
// Exact queue IDs must come from independently pinned protected configuration.
// Only push request, pull receipt and ACK receipt. No other API methods.
export function createPublisherQueueClient({account,requestQ,receiptQ,expectedAccountSha256,expectedRequestQ,expectedReceiptQ,token,scopeReviewed=false,fetcher=fetch}={}){
 must(scopeReviewed===true&&typeof token==='string'&&token.length>0&&typeof fetcher==='function');
 must([account,requestQ,receiptQ].every(x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x))&&requestQ!==receiptQ&&requestQ===expectedRequestQ&&receiptQ===expectedReceiptQ&&typeof expectedAccountSha256==='string'&&/^[a-f0-9]{64}$/.test(expectedAccountSha256));
 async function call(q,suffix,body){
  const fp=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(account))),b=>b.toString(16).padStart(2,'0')).join('');must(fp===expectedAccountSha256);
  const raw=JSON.stringify(body);must(enc.encode(raw).length<=100000);
  const r=await fetcher('https://api.cloudflare.com/client/v4/accounts/'+account+'/queues/'+q+'/messages'+suffix,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:raw,redirect:'error',signal:AbortSignal.timeout(10000)});
  must(r.ok&&r.body);const reader=r.body.getReader();let n=0;const chunks=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;must(n<=128000);chunks.push(value)}}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
  const x=JSON.parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Buffer.concat(chunks)));
  must(x.success===true&&(!Object.hasOwn(x,'errors')||(Array.isArray(x.errors)&&x.errors.length===0))&&object(x.result));return x.result;
 }
 return {
  async pushRequest(e){must(envelope(e));await call(requestQ,'',{body:e,content_type:'json'});return true},
  async pullReceipt(){const r=await call(receiptQ,'/pull',{batch_size:1,visibility_timeout_ms:60000});must(Array.isArray(r.messages)&&r.messages.length<=1);return r.messages.length?decodeCloudflareReceipt(r.messages[0]):null},
  async ackReceipt(l){must(lease(l));const r=await call(receiptQ,'/ack',{acks:[{lease_id:l}],retries:[]});must(r.ackCount===1&&r.retryCount===0&&(!Object.hasOwn(r,'warnings')||(object(r.warnings)&&Object.keys(r.warnings).length===0)));return true}
 };
}
