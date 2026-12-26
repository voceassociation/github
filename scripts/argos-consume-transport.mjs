// Proposed private transport contract. No deployed endpoint or credentials.
// The independent owner must pin separate transport identities and wire the
// broker to the existing private ARGOS Durable Object. Production HOLD remains.
const enc=new TextEncoder();
const hex=(x,n)=>typeof x==='string'&&x.length===n&&/^[0-9a-f]+$/.test(x);
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys.split(',').sort().join(',');
const must=x=>{if(!x)throw Error('ARGOS transport denied')};
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const MAX=48000, AGE=120000;
function fresh(p,now){must(Number.isSafeInteger(p.issued)&&Number.isSafeInteger(p.expires)&&p.issued<=now&&now<p.expires&&p.expires-p.issued<=AGE)}
async function open(e,spki){
 must(exact(e,'payload,signature')&&typeof e.payload==='string'&&typeof e.signature==='string'&&enc.encode(JSON.stringify(e)).length<=MAX&&/^[A-Za-z0-9_-]{86}$/.test(e.signature));
 const sig=b64(e.signature.replaceAll('-','+').replaceAll('_','/')+'==');
 must(btoa(String.fromCharCode(...sig)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')===e.signature);
 const k=await crypto.subtle.importKey('spki',b64(spki),'Ed25519',false,['verify']);
 must(await crypto.subtle.verify('Ed25519',k,sig,enc.encode(e.payload)));
 const p=JSON.parse(e.payload);must(JSON.stringify(p)===e.payload);return p;
}
async function distinct(a,b){must(typeof a==='string'&&typeof b==='string'&&btoa(String.fromCharCode(...b64(a)))!==btoa(String.fromCharCode(...b64(b))))}
function inputOk(i){
 return exact(i,'operation,pr,headSha,baseSha,mergeSha,target,artifact,environment,action,targetVersionId,verdict,trust')&&i.operation==='consume'&&i.pr===171&&i.target==='github'&&i.environment==='production'&&i.action==='DEPLOY'&&i.targetVersionId===null&&hex(i.headSha,40)&&hex(i.baseSha,40)&&hex(i.mergeSha,40)&&hex(i.artifact,64)&&exact(i.verdict,'payload,signature')&&exact(i.trust,'payload,signature');
}
async function request(e,key){
 const p=await open(e,key);
 must(exact(p,'schema,audience,id,issued,expires,input')&&p.schema==='argos-consume-request-v2'&&p.audience==='voce-argos-independent'&&hex(p.id,64)&&inputOk(p.input));
 fresh(p,Date.now());return {...p,requestDigest:await sha(e.payload)};
}
async function receipt(e,key,r){
 const p=await open(e,key);
 must(exact(p,'schema,audience,id,requestDigest,decision,issued,expires')&&p.schema==='argos-consume-receipt-v2'&&p.audience==='voce-protected-publisher'&&p.id===r.id&&p.requestDigest===r.requestDigest&&['consumed','denied'].includes(p.decision));
 fresh(p,Date.now());must(p.expires===r.expires&&p.issued>=r.issued&&Date.now()<r.expires);return p;
}
function id(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')}
// Publisher can only interpret a correctly signed, correlated consumed receipt.
// exchange must send once; timeout or malformed response is a hard failure.
export function createConsumeTransport({requestKey,receiptKey,signRequest,exchange}){
 return async input=>{
  try{
   await distinct(requestKey,receiptKey);must(inputOk(input)&&typeof signRequest==='function'&&typeof exchange==='function');
   const issued=Date.now(),p={schema:'argos-consume-request-v2',audience:'voce-argos-independent',id:id(),issued,expires:issued+AGE,input};
   const envelope=await signRequest(p),r=await request(envelope,requestKey);
   must(envelope.payload===JSON.stringify(p));
   const reply=await exchange(envelope,{id:r.id,expires:r.expires,verify:async response=>receipt(response,receiptKey,r)});
   return (await receipt(reply,receiptKey,r)).decision==='consumed';
  }catch{return false}
 };
}
// Independent broker side: claim must be persistent and atomic, and check must
// call the actual private ARGOS authority with operation=consume. No retry on
// missing/ambiguous result. Only the independent transport signer seals receipts.
export async function processConsumeTransport({envelope,requestKey,receiptKey,claim,check,signReceipt}){
 await distinct(requestKey,receiptKey);
 const r=await request(envelope,requestKey);
 must(typeof claim==='function'&&typeof check==='function'&&typeof signReceipt==='function');
 if(await claim({id:r.id,requestDigest:r.requestDigest,expires:r.expires})!==true)return null;
 if(Date.now()>=r.expires)return null;
 const consumed=await check(r.input); // real private RPC to independently governed ledger
 must(consumed===true||consumed===false);
 const issued=Date.now();must(issued<r.expires);
 const p={schema:'argos-consume-receipt-v2',audience:'voce-protected-publisher',id:r.id,requestDigest:r.requestDigest,decision:consumed===true?'consumed':'denied',issued,expires:r.expires};
 const response=await signReceipt(p);await receipt(response,receiptKey,r);must(response.payload===JSON.stringify(p));return response;
}

// Real queue-adapter interface (compatible with independent queueClient).
// The transport owner supplies the authenticated client only after scope review.
// Exactly one push; pull polling is bounded by the signed request expiry and count. Never
// ack an unverified/unrelated receipt or retry an ambiguous push/ack.
export function makeQueueExchange(client,{persistRequest,persistReceipt,persistAck,pollMs=1000,maxPolls=20}={}){
 if(![persistRequest,persistReceipt,persistAck].every(f=>typeof f==='function')||!client||!['pushRequest','pullReceipt','ackReceipt'].every(k=>typeof client[k]==='function')||!Number.isSafeInteger(pollMs)||pollMs<100||pollMs>5000||!Number.isSafeInteger(maxPolls)||maxPolls<1||maxPolls>20)throw Error('invalid queue interface');
 return async (envelope,{id,expires,verify})=>{
  must(typeof verify==='function'&&Number.isSafeInteger(expires)&&Date.now()<expires);
  must(hex(id,64)&&exact(envelope,'payload,signature'));
  const raw=JSON.stringify(envelope), snapshot=Object.freeze(JSON.parse(raw));
  const p=JSON.parse(snapshot.payload);
  must(p.id===id&&p.expires===expires&&JSON.stringify(p)===snapshot.payload&&enc.encode(raw).length<=MAX);
  must(await persistRequest({id,raw,expires})===true&&Date.now()<expires);
  must(await client.pushRequest(snapshot)===true);
  for(let polls=0;polls<maxPolls&&Date.now()<expires;polls++){
   const message=await client.pullReceipt();
   if(message===null){if(polls+1<maxPolls)await new Promise(resolve=>setTimeout(resolve,Math.min(pollMs,Math.max(0,expires-Date.now()))));continue}
   must(exact(message,'lease,envelope')&&typeof message.lease==='string'&&Date.now()<expires);
   const receiptRaw=JSON.stringify(message.envelope), receiptSnapshot=Object.freeze(JSON.parse(receiptRaw)), lease=message.lease;
   await verify(receiptSnapshot); // authenticate and correlate before journaling
   must(await persistReceipt({id,raw:receiptRaw,lease,expires})===true&&Date.now()<expires);
   must(await client.ackReceipt(lease)===true);
   must(await persistAck({id,raw:receiptRaw,lease,expires})===true);
   must(Date.now()<expires);
   return receiptSnapshot;
  }
  throw Error('receipt timed out; reconcile, do not replay');
 };
}
