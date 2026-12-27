// Production owner-only entry point, not connected to GitHub Actions.
// No cloud call without authenticated independent policy, release and final owner OK.
// No fallback/retry/rollback. The only production effect is a version deployment
// of exactly the independently approved frozen v2 payload on the existing Worker.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createPrivateKey,createPublicKey,sign,verify} from 'node:crypto';
import {createConsumeTransport,makeQueueExchange} from './argos-consume-transport.mjs';
import {createPublisherQueueClient,ownerTransportJournal} from './argos-publisher-queue-client.mjs';
import {sha256,must,hex,exact,uuid,canonical,releaseFields,releaseIdentity,parseFrozenPayload} from './argos-release-payload-v2.mjs';
import {assertProductionCommissioningBinding,AUTHORITY_ACCOUNT_PIN} from './argos-production-binding.mjs';

function key(s,fp){
 must(typeof s==='string'&&hex(fp,64));const b=Buffer.from(s,'base64');must(b.toString('base64')===s&&sha256(b)===fp);
 const k=createPublicKey({key:b,type:'spki',format:'der'});must(k.asymmetricKeyType==='ed25519');return k;
}
function open(e,k){
 must(exact(e,'payload,signature')&&typeof e.payload==='string'&&Buffer.byteLength(e.payload)<=65536&&typeof e.signature==='string'&&/^[A-Za-z0-9_-]{86}$/.test(e.signature));
 const b=Buffer.from(e.signature,'base64url');must(b.length===64&&b.toString('base64url')===e.signature&&verify(null,Buffer.from(e.payload),k,b));
 return canonical(Buffer.from(e.payload));
}
const rootKeys=['request','receipt','verdict','attestor','owner'];
function roots(pins){
 must(exact(pins,rootKeys.join(',')));
 const keys={};for(const n of rootKeys){must(exact(pins[n],'spki,sha256'));keys[n]=key(pins[n].spki,pins[n].sha256)}
 must(new Set(rootKeys.map(n=>pins[n].sha256)).size===rootKeys.length);return keys;
}
const same=(a,b,fields)=>fields.every(k=>Object.hasOwn(a,k)&&Object.hasOwn(b,k)&&a[k]===b[k]);
const releasePolicyKeys=[...releaseFields,'artifact','metadataSha256','schema','publisherAccount','queueAccount','requestQ','receiptQ','baselineDeployment','baselineVersion','auditSha256','auditUntil','pinsSha256','budgetAdditionalEUR','ledgerSha','expires','preflight'];
// Independently signed preflight evidence is mandatory; local bounds are not
// a declaration of current plan or quota. The audit must prove the baseline
// settings, MIME parity and free quota using separate authenticated evidence.
const API_READ_TIMEOUT_MS=5000,API_WRITE_TIMEOUT_MS=15000,CONSUME_TIMEOUT_MS=120000,POST_CONSUME_FIXED_READS=14,POST_CONSUME_FIXED_WRITES=3,MARGIN_MS=10000;
export function validateWirePreflight(frozen,p,until,now=Date.now()){
 const q=p.preflight;
 must(exact(q,'manifestSha256,mimeManifestSha256,headersSha256,redirectsSha256,settingsEvidenceSha256,settingsSha256,scriptSettingsSha256,schedulesSha256,quotaEvidenceSha256,timingEvidenceSha256,checkedAt,maxBuckets,maxTransferBytes,worstCaseMs'));
 for(const f of ['manifestSha256','mimeManifestSha256','settingsEvidenceSha256','settingsSha256','scriptSettingsSha256','schedulesSha256','quotaEvidenceSha256','timingEvidenceSha256'])must(hex(q[f],64));
 must(q.manifestSha256===sha256(JSON.stringify(frozen.manifest)));
 must(q.mimeManifestSha256===sha256(JSON.stringify(frozen.assets.map(f=>[f.path,f.contentType]))));
 const cfg=frozen.metadata.assets.config;
 for(const [field,name] of [['headersSha256','_headers'],['redirectsSha256','_redirects']])must(q[field]===(Object.hasOwn(cfg,name)?sha256(cfg[name]):null));
 must(Number.isSafeInteger(q.checkedAt)&&q.checkedAt<=now&&now-q.checkedAt<=86400000);
 // Conservative uncompressed module bound; no relying on favorable compression.
 must(frozen.assets.length<=20000&&frozen.modules.reduce((n,f)=>n+f.bytes.length,0)+Buffer.byteLength(JSON.stringify(frozen.metadata))<=3*1024*1024);
 must(Number.isSafeInteger(q.maxBuckets)&&q.maxBuckets>=0&&q.maxBuckets<=20&&Number.isSafeInteger(q.maxTransferBytes)&&q.maxTransferBytes>=0&&q.maxTransferBytes<=q.maxBuckets*50*1024*1024);
 const minimum=CONSUME_TIMEOUT_MS+POST_CONSUME_FIXED_READS*API_READ_TIMEOUT_MS+(POST_CONSUME_FIXED_WRITES+q.maxBuckets)*API_WRITE_TIMEOUT_MS+MARGIN_MS;
 must(Number.isSafeInteger(q.worstCaseMs)&&q.worstCaseMs>=minimum&&until-now>=q.worstCaseMs);
 return true;
}
// Pure authentication: no live access. Independent attestor signs policy as a
// distinct document; owner's separate OK binds exact policy and BOTH envelopes.
export function authenticateProduction({pins,routingPins,policy,release,approval,artifact},now=Date.now()){
 const k=roots(pins);
 const p=open(policy,k.attestor),v=open(release?.verdict,k.verdict),t=open(release?.trust,k.attestor),o=open(approval,k.owner);
 must(exact(p,releasePolicyKeys.join(','))&&p.schema==='argos-publisher-policy-v1'&&p.budgetAdditionalEUR===0&&hex(p.auditSha256,64)&&p.pinsSha256===sha256(JSON.stringify(pins)));
 releaseIdentity(Object.fromEntries(releaseFields.map(f=>[f,p[f]])));
 assertProductionCommissioningBinding(p,pins,routingPins);
 must([p.publisherAccount,p.queueAccount,p.requestQ,p.receiptQ].every(x=>hex(x,32))&&p.publisherAccount!==p.queueAccount&&p.requestQ!==p.receiptQ&&uuid(p.baselineDeployment)&&uuid(p.baselineVersion)&&hex(p.ledgerSha,40));
 must(Number.isSafeInteger(p.auditUntil)&&Number.isSafeInteger(p.expires)&&now<p.expires&&p.expires<=p.auditUntil);
 must(exact(release,'verdict,trust')&&v.schema==='voce-argos-release-v1'&&v.repository==='voceassociation/github'&&v.verdict==='PASS'&&v.scope==='mcp-excellence-predictive-intelligence'&&Array.isArray(v.anomalies)&&v.anomalies.length===0);
 must(t.schema==='argos-trust-v1'&&t.enabled===true&&t.fingerprint===pins.verdict.sha256&&t.releaseDigest===sha256(release.verdict.payload)&&t.ledger===p.ledgerSha&&t.scope===v.scope);
 const fields=[...releaseFields,'artifact'];must(same(p,v,fields)&&same(p,t,fields));
 must((hex(v.nonce,32)||hex(v.nonce,64))&&Array.isArray(t.revokedNonces)&&t.revokedNonces.length<=32&&!t.revokedNonces.includes(v.nonce)&&Number.isSafeInteger(t.epoch)&&t.epoch>0);
 must(Number.isSafeInteger(t.checked)&&Number.isSafeInteger(t.until)&&t.checked<=now&&now<t.until&&t.until-t.checked<=300000);
 const issued=Date.parse(v.issuedAt),expires=Date.parse(v.expiresAt);
 must(typeof v.issuedAt==='string'&&v.issuedAt.endsWith('Z')&&typeof v.expiresAt==='string'&&v.expiresAt.endsWith('Z')&&Number.isFinite(issued)&&issued<=now&&now<expires&&expires-issued<=86400000);
 must(Array.isArray(v.evidence)&&v.evidence.length>0&&v.evidence.every(u=>typeof u==='string'&&u.startsWith('https://github.com/voceassociation/github/')));
 must(Array.isArray(v.ci)&&v.ci.length>=2&&JSON.stringify(v.ci)===JSON.stringify(t.ci)&&new Set(v.ci.map(c=>String(c.runId))).size===v.ci.length&&v.ci.every(c=>/^[1-9][0-9]*$/.test(String(c.runId))&&c.conclusion==='success'&&hex(c.artifactSha256,64))&&v.ci.some(c=>c.artifactSha256===p.artifact));
 must(exact(o,'schema,decision,policyDigest,verdictDigest,trustDigest,nonce,approvedAt,until')&&o.schema==='argos-owner-final-ok-v1'&&o.decision==='OK'&&o.policyDigest===sha256(policy.payload)&&o.verdictDigest===sha256(release.verdict.payload)&&o.trustDigest===sha256(release.trust.payload)&&o.nonce===v.nonce&&Number.isSafeInteger(o.approvedAt)&&issued<=o.approvedAt&&o.approvedAt<=now&&Number.isSafeInteger(o.until)&&now<o.until&&o.until<=Math.min(t.until,expires,p.expires));
 const frozen=parseFrozenPayload(artifact,p),until=Math.min(t.until,expires,p.expires,p.auditUntil,o.until);
 validateWirePreflight(frozen,p,until,now);
 return {p,v,t,o,frozen,until,input:{operation:'consume',...Object.fromEntries(fields.map(f=>[f,p[f]])),verdict:release.verdict,trust:release.trust}};
}
function ownedDir(dir){
 const s=fs.lstatSync(dir);must(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o777)===0o700);return dir;
}
function privateRead(dir,name,max){
 const fd=fs.openSync(path.join(dir,name),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
 try{const a=fs.fstatSync(fd);must(a.isFile()&&a.uid===process.getuid()&&(a.mode&0o777)===0o600&&a.nlink===1&&a.size>0&&a.size<=max);const b=fs.readFileSync(fd),z=fs.fstatSync(fd);must(b.length===a.size&&z.size===a.size&&z.mtimeMs===a.mtimeMs&&z.ctimeMs===a.ctimeMs);return b}finally{fs.closeSync(fd)}
}
function durable(dir,nonce){
 must(hex(nonce,32)||hex(nonce,64));
 const syncDir=()=>{const fd=fs.openSync(dir,'r');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}};syncDir();
 // Permanent exclusive attempt marker BEFORE any external write; no lock removal.
 function record(step,data){const f=path.join(dir,'release-'+nonce+'-'+step+'.json');const fd=fs.openSync(f,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify({step,time:Date.now(),...data})+'\n');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}syncDir()}
 return record;
}
function token(raw){const s=raw.toString('utf8').trim();must(/^[A-Za-z0-9_-]{20,512}$/.test(s));return s}
function hasNoErrors(x){return x&&x.success===true&&(!Object.hasOwn(x,'errors')||x.errors===null||Array.isArray(x.errors)&&x.errors.length===0)&&x.result!==null&&typeof x.result==='object'}
function deployment(r){must(uuid(r?.id)&&Array.isArray(r.versions)&&r.versions.length===1&&r.versions[0].percentage===100&&uuid(r.versions[0].version_id));return {deploymentId:r.id,versionId:r.versions[0].version_id}}
// Canonicalize provider snapshots privately; never emit binding values or tokens.
const stable=x=>Array.isArray(x)?x.map(stable):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
export function providerSnapshotSha256(result,kind){
 must(result!==null&&typeof result==='object'&&!Array.isArray(result));
 const x=structuredClone(result);
 if(kind==='settings'){
  // Version annotations are informational, not runtime settings.
  delete x.annotations;
  must(Array.isArray(x.bindings));const names=new Set();
  for(const b of x.bindings){must(typeof b.name==='string'&&!names.has(b.name));names.add(b.name)}
  x.bindings.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
 }
 return sha256(JSON.stringify(stable(x)));
}
// Private closure: cannot be invoked through the local rehearsal callback API.
function cloudflareProvider(p,credential,check,record){
 const base='https://api.cloudflare.com/client/v4/accounts/'+p.publisherAccount;
 const worker='/workers/scripts/github';
 async function call(route,method='GET',body,auth=credential){
  check();const headers={authorization:'Bearer '+auth};if(typeof body==='string')headers['content-type']='application/json';
  const r=await fetch(base+route,{method,headers,body,redirect:'error',signal:AbortSignal.timeout(method==='GET'?API_READ_TIMEOUT_MS:API_WRITE_TIMEOUT_MS)});
  must(r.ok&&r.body);let length=0;const chunks=[];const reader=r.body.getReader();
  try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;must(length<=8*1024*1024);chunks.push(value)}}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
  const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));must(hasNoErrors(x));return {status:r.status,result:x.result};
 }
 async function active(){const {result}=await call(worker+'/deployments');must(Array.isArray(result.deployments)&&result.deployments.length>0);return deployment(result.deployments[0])}
 async function requireBaseline(){const r=await active();must(r.deploymentId===p.baselineDeployment&&r.versionId===p.baselineVersion);return r}
 async function requireLatest(id){const {result}=await call(worker+'/versions?per_page=1');must(Array.isArray(result.items)&&result.items.length===1&&result.items[0].id===id)}
 async function requireSettings(){
  for(const [endpoint,field] of [['settings','settingsSha256'],['script-settings','scriptSettingsSha256'],['schedules','schedulesSha256']]){const {result}=await call(worker+'/'+endpoint);must(providerSnapshotSha256(result,endpoint)===p.preflight[field])}
 }
 return {requireBaseline,requireLatest,requireSettings,
 async stage(frozen){
  // No use of keep_assets, no script PUT, no route/settings/migration API.
  await requireBaseline();record('asset-session-intent',{artifact:frozen.digest});
  const session=await call(worker+'/assets-upload-session','POST',JSON.stringify({manifest:frozen.manifest}));
  const {buckets,jwt}=session.result;must(Array.isArray(buckets)&&buckets.length<=p.preflight.maxBuckets&&typeof jwt==='string'&&jwt.length>0);
  const requested=new Set();for(const bucket of buckets){must(Array.isArray(bucket)&&bucket.length>0);for(const h of bucket){must(frozen.byHash.has(h)&&!requested.has(h));requested.add(h)}}
  const transferBytes=[...requested].reduce((n,h)=>n+4*Math.ceil(frozen.byHash.get(h).bytes.length/3),0);must(transferBytes<=p.preflight.maxTransferBytes);
  let complete=jwt;
  for(let i=0;i<buckets.length;i++){
   const form=new FormData();let total=0;for(const h of buckets[i]){const f=frozen.byHash.get(h);const b=f.bytes.toString('base64');total+=b.length;must(total<=50*1024*1024);form.append(h,new Blob([b],{type:f.contentType}),h)}
   record('asset-bucket-'+i+'-intent',{count:buckets[i].length});
   const a=await call('/workers/assets/upload?base64=true','POST',form,jwt);
   if(i+1===buckets.length){must(a.status===201&&typeof a.result.jwt==='string'&&a.result.jwt.length>0);complete=a.result.jwt}
   else must(a.status===202&&Object.keys(a.result).length===0);
   record('asset-bucket-'+i+'-confirmed',{count:buckets[i].length});
  }
  await requireBaseline();await requireLatest(p.baselineVersion);const form=new FormData(),metadata={...frozen.metadata,assets:{...frozen.metadata.assets,jwt:complete}};
  form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
  for(const f of frozen.modules)form.append(f.path,new Blob([f.bytes],{type:f.contentType}),f.path);
  record('version-upload-intent',{artifact:frozen.digest});
  const {result}=await call(worker+'/versions','POST',form);must(uuid(result.id)&&result.id!==p.baselineVersion);
  record('version-upload-confirmed',{artifact:frozen.digest,versionId:result.id});
  await requireBaseline();await requireLatest(result.id);return result.id;
 },
 async activate(versionId,digest){
  must(uuid(versionId)&&versionId!==p.baselineVersion&&digest===p.artifact);
  await requireBaseline();await requireLatest(versionId);await requireSettings();record('activation-intent',{versionId,artifact:digest});
  const {result}=await call(worker+'/deployments','POST',JSON.stringify({strategy:'percentage',versions:[{version_id:versionId,percentage:100}]}));
  const deployed=deployment(result);must(deployed.versionId===versionId);
  const observed=await active();must(observed.deploymentId===deployed.deploymentId&&observed.versionId===versionId);
  await requireSettings();record('activation-confirmed',{...observed,artifact:digest});return observed;
 }};
}
export async function executeOwnerProduction(){
 try{
  // Mac owner environment only; no invocation from CI/shared executor. Trust pins
  // must have been installed/authenticated independently under exclusive custody.
  must(process.platform==='darwin'&&typeof process.getuid==='function'&&!process.env.CI&&!process.env.GITHUB_ACTIONS);
  const home=fs.realpathSync(os.homedir());must(home.startsWith('/Users/')&&!home.includes('/shared/'));
  const dir=ownedDir(path.join(home,'.argos-publisher-release-v1')),transportDir=ownedDir(path.join(home,'.argos-publisher-request-v1'));
  const read=(f,max=100000)=>privateRead(dir,f,max),doc=f=>canonical(read(f));
  const material={pins:doc('trust-pins.json'),routingPins:doc('routing-pins.json'),policy:doc('publisher-policy.json'),release:doc('release-envelopes.json'),approval:doc('owner-final-ok.json'),artifact:read('frozen-payload.json',256*1024*1024)};
  const a=authenticateProduction(material);
  // No real operation if stale, even after an irreversible intent. The exact
  // authenticated payload is copied into process memory and never rebuilt.
  const check=()=>must(Date.now()<a.until);
  const record=durable(dir,a.v.nonce);
  const requestKey=createPrivateKey(privateRead(transportDir,'request-private.pem',10000));
  must(requestKey.asymmetricKeyType==='ed25519'&&createPublicKey(requestKey).export({type:'spki',format:'der'}).toString('base64')===material.pins.request.spki);
  const queueToken=token(read('queue-token')),publisherToken=token(read('publisher-token'));must(queueToken!==publisherToken);
  const client=createPublisherQueueClient({account:a.p.queueAccount,requestQ:a.p.requestQ,receiptQ:a.p.receiptQ,expectedAccountSha256:AUTHORITY_ACCOUNT_PIN,expectedRequestQ:material.routingPins.requestQ,expectedReceiptQ:material.routingPins.receiptQ,token:queueToken,scopeReviewed:true});
  const consume=createConsumeTransport({requestKey:material.pins.request.spki,receiptKey:material.pins.receipt.spki,signRequest:async m=>{const payload=JSON.stringify(m);return {payload,signature:sign(null,Buffer.from(payload),requestKey).toString('base64url')}},exchange:makeQueueExchange(client,ownerTransportJournal({custodyConfirmed:true}))});
  const provider=cloudflareProvider(a.p,publisherToken,check,record);
  record('attempt',{artifact:a.p.artifact,policyDigest:sha256(material.policy.payload),verdictDigest:sha256(material.release.verdict.payload),trustDigest:sha256(material.release.trust.payload),ownerOkDigest:sha256(material.approval.payload)});
  await provider.requireBaseline();await provider.requireLatest(a.p.baselineVersion);await provider.requireSettings();check();
  validateWirePreflight(a.frozen,a.p,a.until);
  record('consume-intent',{artifact:a.p.artifact});
  must(await consume(a.input)===true);record('consume-confirmed',{artifact:a.p.artifact});
  check();const id=await provider.stage(a.frozen);check();return {ok:true,receipt:await provider.activate(id,a.p.artifact)};
 }catch{return {ok:false,reason:'ARGOS HOLD or ambiguous state: reconcile independently; never retry'};}
}
