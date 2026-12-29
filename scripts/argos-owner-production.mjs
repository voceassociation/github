// Production owner-only entry point, not connected to GitHub Actions.
// Proposed split: assets-only PREPARE requires separate attestor+owner authorization.
// RELEASE requires fresh dual signatures, signed receipt, and owner OK before mutation.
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
const ROOT_PINS_SHA='fead7d385f0827ff56bba4ed14104816bd4b84d1dc8350440f0e400c1b2da033';
const ROUTING_PINS_SHA='729757d4487963ea69c9d8284b51250f88c1cc511d713666924291b4f0cd5724';
function requireEnrolledPins(pins,routingPins){must(sha256(JSON.stringify(pins))===ROOT_PINS_SHA&&sha256(JSON.stringify(routingPins))===ROUTING_PINS_SHA)}
function roots(pins){
 must(exact(pins,rootKeys.join(',')));
 const keys={};for(const n of rootKeys){must(exact(pins[n],'spki,sha256'));keys[n]=key(pins[n].spki,pins[n].sha256)}
 must(new Set(rootKeys.map(n=>pins[n].sha256)).size===rootKeys.length);return keys;
}
const same=(a,b,fields)=>fields.every(k=>Object.hasOwn(a,k)&&Object.hasOwn(b,k)&&a[k]===b[k]);
const credentialFields=['publisherTokenSha256','queueTokenSha256','permissionsEvidenceSha256','exclusivePublisherEvidenceSha256'];
function requireCredentialEvidence(p){for(const k of credentialFields)must(hex(p[k],64));must(p.publisherTokenSha256!==p.queueTokenSha256)}
const releasePolicyKeys=[...releaseFields,'artifact','metadataSha256','schema','publisherAccount','queueAccount','requestQ','receiptQ','baselineDeployment','baselineVersion','auditSha256','auditUntil','pinsSha256','budgetAdditionalEUR','ledgerSha','expires','preflight'];
// Independently signed preflight evidence is mandatory; local bounds are not
// a declaration of current plan or quota. The audit must prove the baseline
// settings, MIME parity and free quota using separate authenticated evidence.
const API_READ_TIMEOUT_MS=5000,API_WRITE_TIMEOUT_MS=15000,CONSUME_TIMEOUT_MS=120000,POST_CONSUME_FIXED_READS=14,POST_CONSUME_FIXED_WRITES=3,MARGIN_MS=10000;
export function validateWirePreflight(frozen,p,until,now=Date.now(),mode="legacy"){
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
 const minimum=mode==="prepared-release"
  ? preparedReleaseMinimumMs()
  : mode==="assets-only"
   ? 11*API_READ_TIMEOUT_MS+(1+q.maxBuckets)*API_WRITE_TIMEOUT_MS+MARGIN_MS
   : CONSUME_TIMEOUT_MS+POST_CONSUME_FIXED_READS*API_READ_TIMEOUT_MS+(POST_CONSUME_FIXED_WRITES+q.maxBuckets)*API_WRITE_TIMEOUT_MS+MARGIN_MS;
 must(Number.isSafeInteger(q.worstCaseMs)&&q.worstCaseMs>=minimum&&until-now>=q.worstCaseMs);
 return true;
}
// Pure authentication: no live access. Independent attestor signs policy as a
// distinct document; owner's separate OK binds exact policy and BOTH envelopes.
function authenticateRelease({pins,routingPins,policy,release,approval,artifact,preparation},now=Date.now(),prepared=false){
 const k=roots(pins);
 const p=open(policy,k.attestor),v=open(release?.verdict,k.verdict),t=open(release?.trust,k.attestor),o=open(approval,k.owner);
 const prepFields=['prepareReceiptDigest','prepareNonce','completionJwtSha256'];
 if(prepared){requireEnrolledPins(pins,routingPins);requireCredentialEvidence(p)}
 must(exact(p,[...releasePolicyKeys,...(prepared?[...prepFields,...credentialFields]:[])].join(','))&&p.schema===(prepared?'argos-publisher-policy-v2':'argos-publisher-policy-v1')&&p.budgetAdditionalEUR===0&&hex(p.auditSha256,64)&&p.pinsSha256===sha256(JSON.stringify(pins)));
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
 const frozen=parseFrozenPayload(artifact,p);
 let until=Math.min(t.until,expires,p.expires,p.auditUntil,o.until),completionJwt;
 if(prepared){
  must(artifact.length===149100811);
  must(same(p,v,prepFields)&&same(p,t,prepFields)&&p.prepareNonce!==v.nonce);
  const x=authenticatePrepareReceipt({pins,routingPins,preparation,p,frozen},now);
  until=Math.min(until,x.expiresAt);completionJwt=x.completionJwt;
 }
 validateWirePreflight(frozen,p,until,now,prepared?"prepared-release":"legacy");
 return {p,v,t,o,frozen,until,completionJwt,input:{operation:'consume',...Object.fromEntries(fields.map(f=>[f,p[f]])),verdict:release.verdict,trust:release.trust}};
}
export function authenticateProduction(material,now=Date.now()){return authenticateRelease(material,now,false)}
export function authenticatePreparedProduction(material,now=Date.now()){return authenticateRelease(material,now,true)}
const nonceOk=n=>hex(n,32)||hex(n,64);
const prepScope='assets-only-no-publication';
const prepPolicyKeys=[...releasePolicyKeys.filter(x=>x!=='ledgerSha'),'prepareNonce','scope',...credentialFields];
const prepBindingFields=[...releaseFields,'artifact','metadataSha256','publisherAccount','baselineDeployment','baselineVersion',...credentialFields];
function prepareAuthorization({pins,routingPins,policy,approval},now){
 requireEnrolledPins(pins,routingPins);const k=roots(pins),p=open(policy,k.attestor),o=open(approval,k.owner);requireCredentialEvidence(p);
 must(exact(p,prepPolicyKeys.join(','))&&p.schema==='argos-asset-prepare-policy-v1'&&p.scope===prepScope&&nonceOk(p.prepareNonce)&&p.budgetAdditionalEUR===0&&hex(p.auditSha256,64)&&p.pinsSha256===sha256(JSON.stringify(pins)));
 releaseIdentity(Object.fromEntries(releaseFields.map(f=>[f,p[f]])));
 assertProductionCommissioningBinding(p,pins,routingPins);
 must([p.publisherAccount,p.queueAccount,p.requestQ,p.receiptQ].every(x=>hex(x,32))&&p.publisherAccount!==p.queueAccount&&p.requestQ!==p.receiptQ&&uuid(p.baselineDeployment)&&uuid(p.baselineVersion));
 must(Number.isSafeInteger(p.auditUntil)&&Number.isSafeInteger(p.expires)&&now<p.expires&&p.expires<=p.auditUntil);
 must(exact(o,'schema,decision,policyDigest,prepareNonce,approvedAt,until')&&o.schema==='argos-owner-prepare-ok-v1'&&o.decision==='OK_ASSETS_ONLY'&&o.policyDigest===sha256(policy.payload)&&o.prepareNonce===p.prepareNonce&&Number.isSafeInteger(o.approvedAt)&&o.approvedAt<=now&&Number.isSafeInteger(o.until)&&o.approvedAt<o.until&&now<o.until&&o.until<=p.expires&&o.until-o.approvedAt<=3600000);
 return {p,o,until:Math.min(p.expires,p.auditUntil,o.until)};
}
export function authenticateAssetPrepare(material,now=Date.now()){
 const a=prepareAuthorization(material,now);must(material.artifact?.length===149100811);const frozen=parseFrozenPayload(material.artifact,a.p);
 validateWirePreflight(frozen,a.p,a.until,now,'assets-only');
 return {...a,frozen};
}
function jwtExpiry(jwt,completedAt){
 must(typeof jwt==='string'&&jwt.length>0&&jwt.length<=16384);
 const parts=jwt.split('.');must(parts.length===3&&parts.every(s=>/^[A-Za-z0-9_-]+$/.test(s)));
 const b=Buffer.from(parts[1],'base64url');must(b.toString('base64url')===parts[1]);
 const claims=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
 must(Number.isSafeInteger(claims.exp)&&claims.exp>0&&Number.isSafeInteger(claims.exp*1000));
 // The claim is an upper bound, NOT an independent signature verification.
 return Math.min(claims.exp*1000,completedAt+3600000);
}
const observationFields=[...prepBindingFields,'schema','prepareNonce','preparePolicyDigest','prepareOwnerOkDigest','manifestSha256','mimeManifestSha256','headersSha256','redirectsSha256','settingsSha256','scriptSettingsSha256','schedulesSha256','budgetAdditionalEUR','bucketCount','transferBytes','providerTrace','startedAt','completedAt','completionJwtSha256','jwtExpiresAt'];
const receiptFields=[...observationFields,'observationDigest','attestedAt','auditEvidenceSha256','expiresAt'];
export function authenticatePrepareReceipt({pins,routingPins,preparation,p,frozen},now=Date.now()){
 const k=roots(pins);
 must(exact(preparation,'policy,approval,observation,receipt,jwt'));
 const z=open(preparation.observation,k.request),r=open(preparation.receipt,k.attestor);
 must(exact(z,observationFields.join(','))&&z.schema==='argos-assets-prepare-observation-v1'&&exact(r,receiptFields.join(','))&&r.schema==='argos-assets-prepared-v1');
 must(observationFields.filter(f=>f!=='schema'&&f!=='providerTrace').every(f=>r[f]===z[f])&&JSON.stringify(r.providerTrace)===JSON.stringify(z.providerTrace));
 must(hex(r.auditEvidenceSha256,64)&&r.observationDigest===sha256(preparation.observation.payload));
 must(r.prepareNonce===p.prepareNonce&&nonceOk(r.prepareNonce)&&p.prepareReceiptDigest===sha256(preparation.receipt.payload)&&p.completionJwtSha256===r.completionJwtSha256);
 must(same(r,p,prepBindingFields)&&r.budgetAdditionalEUR===0);
 must(Number.isSafeInteger(r.startedAt)&&Number.isSafeInteger(r.completedAt)&&r.startedAt<=r.completedAt&&r.completedAt<=now&&Number.isSafeInteger(r.attestedAt)&&r.completedAt<=r.attestedAt&&r.attestedAt<=now);
 const a=prepareAuthorization({pins,routingPins,policy:preparation.policy,approval:preparation.approval},r.startedAt);
 must(r.completedAt<a.until&&r.preparePolicyDigest===sha256(preparation.policy.payload)&&r.prepareOwnerOkDigest===sha256(preparation.approval.payload)&&a.p.prepareNonce===r.prepareNonce&&same(a.p,r,prepBindingFields));
 for(const f of ['manifestSha256','mimeManifestSha256','headersSha256','redirectsSha256','settingsSha256','scriptSettingsSha256','schedulesSha256'])must(r[f]===p.preflight[f]&&r[f]===a.p.preflight[f]);
 must(Number.isSafeInteger(r.bucketCount)&&r.bucketCount>=0&&r.bucketCount<=p.preflight.maxBuckets&&r.bucketCount<=a.p.preflight.maxBuckets&&Number.isSafeInteger(r.transferBytes)&&r.transferBytes>=0&&r.transferBytes<=p.preflight.maxTransferBytes&&r.transferBytes<=a.p.preflight.maxTransferBytes);
 must(Array.isArray(r.providerTrace)&&r.providerTrace.length===1+r.bucketCount&&r.providerTrace.every((x,i)=>exact(x,'status,ray,responseSha256')&&Number.isInteger(x.status)&&(i===0?x.status>=200&&x.status<300:i===r.bucketCount?x.status===201:x.status===202)&&typeof x.ray==='string'&&x.ray.length>0&&x.ray.length<=256&&hex(x.responseSha256,64)));
 const completionJwt=preparation.jwt;
 must(typeof completionJwt==='string'&&sha256(completionJwt)===r.completionJwtSha256&&r.jwtExpiresAt===jwtExpiry(completionJwt,r.completedAt));
 must(Number.isSafeInteger(r.expiresAt)&&now<r.expiresAt&&r.expiresAt<=Math.min(r.jwtExpiresAt,a.until)&&r.expiresAt-r.completedAt<=3600000);
 validateWirePreflight(frozen,a.p,a.until,r.startedAt,'assets-only');
 return {completionJwt,expiresAt:r.expiresAt,receipt:r};
}
function ownedDir(dir){
 const s=fs.lstatSync(dir);must(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o777)===0o700);return dir;
}
function privateRead(dir,name,max){
 const fd=fs.openSync(path.join(dir,name),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
 try{const a=fs.fstatSync(fd);must(a.isFile()&&a.uid===process.getuid()&&(a.mode&0o777)===0o600&&a.nlink===1&&a.size>0&&a.size<=max);const b=fs.readFileSync(fd),z=fs.fstatSync(fd);must(b.length===a.size&&z.size===a.size&&z.mtimeMs===a.mtimeMs&&z.ctimeMs===a.ctimeMs);return b}finally{fs.closeSync(fd)}
}
function durable(dir,nonce,prefix='release'){
 must(hex(nonce,32)||hex(nonce,64));
 const syncDir=()=>{const fd=fs.openSync(dir,'r');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}};syncDir();
 // Permanent exclusive attempt marker BEFORE any external write; no lock removal.
 function record(step,data){const f=path.join(dir,prefix+'-'+nonce+'-'+step+'.json');const fd=fs.openSync(f,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify({step,time:Date.now(),...data})+'\n');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}syncDir()}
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
// The two phases have disjoint mutation capabilities; no caller can add a URL.
const worker='/workers/scripts/github';
export function providerOperationAllowed(phase,route,method){
 const reads=[worker+'/deployments',worker+'/versions?per_page=1',worker+'/settings',worker+'/script-settings',worker+'/schedules'];
 if(!['PREPARE','RELEASE'].includes(phase))return false;
 if(method==='GET')return reads.includes(route);
 if(method!=='POST')return false;
 return phase==='PREPARE'?[worker+'/assets-upload-session','/workers/assets/upload?base64=true'].includes(route):[worker+'/versions',worker+'/deployments'].includes(route);
}
export function preparedReleaseMinimumMs(){return CONSUME_TIMEOUT_MS+POST_CONSUME_FIXED_READS*API_READ_TIMEOUT_MS+2*API_WRITE_TIMEOUT_MS+MARGIN_MS}
function cloudflareProvider(p,credential,until,record,phase){
 const base='https://api.cloudflare.com/client/v4/accounts/'+p.publisherAccount;
 async function call(route,method='GET',body,auth=credential){
  must(providerOperationAllowed(phase,route,method));
  must(route==='/workers/assets/upload?base64=true'?phase==='PREPARE'&&auth!==credential:auth===credential);
  const remaining=until-Date.now(),timeout=method==='GET'?API_READ_TIMEOUT_MS:API_WRITE_TIMEOUT_MS;
  must(remaining>0&&(method==='GET'||remaining>=timeout+MARGIN_MS));
  const headers={authorization:'Bearer '+auth};if(typeof body==='string')headers['content-type']='application/json';
  const r=await fetch(base+route,{method,headers,body,redirect:'error',signal:AbortSignal.timeout(Math.min(timeout,remaining))});
  must(r.ok&&r.body);let length=0;const chunks=[];const reader=r.body.getReader();
  try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;must(length<=8*1024*1024);chunks.push(value)}}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
  const bytes=Buffer.concat(chunks),x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));must(hasNoErrors(x));must(Date.now()<until);return {status:r.status,result:x.result,ray:r.headers.get('cf-ray')||'',responseSha256:sha256(bytes)};
 }
 async function active(){const {result}=await call(worker+'/deployments');must(Array.isArray(result.deployments)&&result.deployments.length>0);return deployment(result.deployments[0])}
 async function requireBaseline(){const r=await active();must(r.deploymentId===p.baselineDeployment&&r.versionId===p.baselineVersion);return r}
 async function requireLatest(id){const {result}=await call(worker+'/versions?per_page=1');must(Array.isArray(result.items)&&result.items.length===1&&result.items[0].id===id)}
 async function requireSettings(){
  for(const [endpoint,field] of [['settings','settingsSha256'],['script-settings','scriptSettingsSha256'],['schedules','schedulesSha256']]){const {result}=await call(worker+'/'+endpoint);must(providerSnapshotSha256(result,endpoint)===p.preflight[field])}
 }
 return {requireBaseline,requireLatest,requireSettings,
 async prepareAssets(frozen){
  // No use of keep_assets, no script PUT, no route/settings/migration API.
  await requireBaseline();must(until-Date.now()>=(1+p.preflight.maxBuckets)*API_WRITE_TIMEOUT_MS+5*API_READ_TIMEOUT_MS+MARGIN_MS);record('asset-session-intent',{artifact:frozen.digest});
  const session=await call(worker+'/assets-upload-session','POST',JSON.stringify({manifest:frozen.manifest}));
  const trace=x=>({status:x.status,ray:x.ray,responseSha256:x.responseSha256});
  const providerTrace=[trace(session)];must(session.ray.length>0);
  const {buckets,jwt}=session.result;must(Array.isArray(buckets)&&buckets.length<=p.preflight.maxBuckets&&typeof jwt==='string'&&jwt.length>0);
  const requested=new Set();for(const bucket of buckets){must(Array.isArray(bucket)&&bucket.length>0);for(const h of bucket){must(frozen.byHash.has(h)&&!requested.has(h));requested.add(h)}}
  const transferBytes=[...requested].reduce((n,h)=>n+4*Math.ceil(frozen.byHash.get(h).bytes.length/3),0);must(transferBytes<=p.preflight.maxTransferBytes);
  let complete=jwt;
  for(let i=0;i<buckets.length;i++){
   const form=new FormData();let total=0;for(const h of buckets[i]){const f=frozen.byHash.get(h);const b=f.bytes.toString('base64');total+=b.length;must(total<=50*1024*1024);form.append(h,new Blob([b],{type:f.contentType}),h)}
   must(until-Date.now()>=(buckets.length-i)*API_WRITE_TIMEOUT_MS+5*API_READ_TIMEOUT_MS+MARGIN_MS);
   record('asset-bucket-'+i+'-intent',{count:buckets[i].length});
   const a=await call('/workers/assets/upload?base64=true','POST',form,jwt);
   if(i+1===buckets.length){must(a.status===201&&typeof a.result.jwt==='string'&&a.result.jwt.length>0);complete=a.result.jwt}
   else must(a.status===202&&Object.keys(a.result).length===0);
   must(a.ray.length>0);providerTrace.push(trace(a));
   record('asset-bucket-'+i+'-confirmed',{count:buckets[i].length});
  }
  await requireBaseline();await requireLatest(p.baselineVersion);await requireSettings();
  return {completionJwt:complete,bucketCount:buckets.length,transferBytes,providerTrace};
 },
 async stageVersion(frozen,complete){
  // An authenticated prepared token must be supplied by the release validator.
  await requireBaseline();await requireLatest(p.baselineVersion);
  const form=new FormData(),metadata={...frozen.metadata,assets:{...frozen.metadata.assets,jwt:complete}};
  form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
  for(const f of frozen.modules)form.append(f.path,new Blob([f.bytes],{type:f.contentType}),f.path);
  must(until-Date.now()>=2*API_WRITE_TIMEOUT_MS+11*API_READ_TIMEOUT_MS+MARGIN_MS);
  record('version-upload-intent',{artifact:frozen.digest});
  const {result}=await call(worker+'/versions','POST',form);must(uuid(result.id)&&result.id!==p.baselineVersion);
  record('version-upload-confirmed',{artifact:frozen.digest,versionId:result.id});
  await requireBaseline();await requireLatest(result.id);return result.id;
 },
 async activate(versionId,digest){
  must(uuid(versionId)&&versionId!==p.baselineVersion&&digest===p.artifact);
  await requireBaseline();await requireLatest(versionId);await requireSettings();must(until-Date.now()>=API_WRITE_TIMEOUT_MS+4*API_READ_TIMEOUT_MS+MARGIN_MS);record('activation-intent',{versionId,artifact:digest});
  const {result}=await call(worker+'/deployments','POST',JSON.stringify({strategy:'percentage',versions:[{version_id:versionId,percentage:100}]}));
  const deployed=deployment(result);must(deployed.versionId===versionId);
  const observed=await active();must(observed.deploymentId===deployed.deploymentId&&observed.versionId===versionId);
  await requireSettings();record('activation-confirmed',{...observed,artifact:digest});return observed;
 }};
}
function writePrivate(dir,name,bytes){
 const fd=fs.openSync(path.join(dir,name),'wx',0o600);
 try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 const dfd=fs.openSync(dir,'r');try{fs.fsyncSync(dfd)}finally{fs.closeSync(dfd)}
}
function ownerHome(){
 must(process.platform==='darwin'&&typeof process.getuid==='function'&&!process.env.CI&&!process.env.GITHUB_ACTIONS);
 const home=fs.realpathSync(os.homedir());must(home.startsWith('/Users/')&&!home.includes('/shared/'));return home;
}
export async function executeOwnerAssetPrepare(){
 try{
  const home=ownerHome(),dir=ownedDir(path.join(home,'.argos-publisher-release-v1')),transportDir=ownedDir(path.join(home,'.argos-publisher-request-v1'));
  const read=(f,max=100000)=>privateRead(dir,f,max),doc=f=>canonical(read(f));
  const material={pins:doc('trust-pins.json'),routingPins:doc('routing-pins.json'),policy:doc('prepare-policy.json'),approval:doc('prepare-owner-ok.json'),artifact:read('frozen-payload.json',256*1024*1024)};
  const a=authenticateAssetPrepare(material);
  const requestKey=createPrivateKey(privateRead(transportDir,'request-private.pem',10000));
  must(requestKey.asymmetricKeyType==='ed25519'&&createPublicKey(requestKey).export({type:'spki',format:'der'}).toString('base64')===material.pins.request.spki);
  const publisherToken=token(read('publisher-token')),check=()=>must(Date.now()<a.until),record=durable(dir,a.p.prepareNonce,'prepare');
  must(sha256(publisherToken)===a.p.publisherTokenSha256&&sha256(token(read('queue-token')))===a.p.queueTokenSha256);
  const provider=cloudflareProvider(a.p,publisherToken,a.until,record,'PREPARE');
  const startedAt=Date.now();
  record('attempt',{artifact:a.p.artifact,policyDigest:sha256(material.policy.payload),ownerOkDigest:sha256(material.approval.payload)});
  await provider.requireBaseline();await provider.requireLatest(a.p.baselineVersion);await provider.requireSettings();
  check();
  const r=await provider.prepareAssets(a.frozen),completedAt=Date.now(),jwtExpiresAt=jwtExpiry(r.completionJwt,completedAt);
  must(jwtExpiresAt>completedAt&&completedAt<a.until);
  const prefix='prepare-'+a.p.prepareNonce;
  const binding=Object.fromEntries(prepBindingFields.map(f=>[f,a.p[f]]));
  const q=a.p.preflight,obs={...binding,schema:'argos-assets-prepare-observation-v1',prepareNonce:a.p.prepareNonce,preparePolicyDigest:sha256(material.policy.payload),prepareOwnerOkDigest:sha256(material.approval.payload),
   ...Object.fromEntries(['manifestSha256','mimeManifestSha256','headersSha256','redirectsSha256','settingsSha256','scriptSettingsSha256','schedulesSha256'].map(f=>[f,q[f]])),
   budgetAdditionalEUR:0,bucketCount:r.bucketCount,transferBytes:r.transferBytes,providerTrace:r.providerTrace,startedAt,completedAt,completionJwtSha256:sha256(r.completionJwt),jwtExpiresAt};
  const payload=JSON.stringify(obs),signature=sign(null,Buffer.from(payload),requestKey).toString('base64url');
  writePrivate(dir,prefix+'-completion.jwt',r.completionJwt);
  writePrivate(dir,prefix+'-policy.json',JSON.stringify(material.policy));
  writePrivate(dir,prefix+'-owner-ok.json',JSON.stringify(material.approval));
  writePrivate(dir,prefix+'-observation.json',JSON.stringify({payload,signature}));
  record('completed',{observationDigest:sha256(payload),jwtExpiresAt,bucketCount:r.bucketCount,transferBytes:r.transferBytes});
  return {ok:true,phase:'PREPARE',prepareNonce:a.p.prepareNonce,observationDigest:sha256(payload),jwtExpiresAt};
 }catch{return {ok:false,reason:'ARGOS PREPARE HOLD or ambiguous state: reconcile independently; never retry'}}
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
  const signedPolicy=open(material.policy,roots(material.pins).attestor);
  must(signedPolicy.schema==='argos-publisher-policy-v2'&&nonceOk(signedPolicy.prepareNonce));
  const prefix='prepare-'+signedPolicy.prepareNonce;
  material.preparation={policy:doc(prefix+'-policy.json'),approval:doc(prefix+'-owner-ok.json'),observation:doc(prefix+'-observation.json'),receipt:doc(prefix+'-receipt.json'),jwt:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(read(prefix+'-completion.jwt',16384))};
  const a=authenticatePreparedProduction(material);
  // Preflight five GETs + the post-consume envelope; refuse before consumption.
  must(a.until-Date.now()>=a.p.preflight.worstCaseMs+5*API_READ_TIMEOUT_MS);
  // No real operation if stale, even after an irreversible intent. The exact
  // authenticated payload is copied into process memory and never rebuilt.
  const check=()=>must(Date.now()<a.until);
  const record=durable(dir,a.v.nonce);
  const requestKey=createPrivateKey(privateRead(transportDir,'request-private.pem',10000));
  must(requestKey.asymmetricKeyType==='ed25519'&&createPublicKey(requestKey).export({type:'spki',format:'der'}).toString('base64')===material.pins.request.spki);
  const queueToken=token(read('queue-token')),publisherToken=token(read('publisher-token'));must(queueToken!==publisherToken&&sha256(queueToken)===a.p.queueTokenSha256&&sha256(publisherToken)===a.p.publisherTokenSha256);
  const client=createPublisherQueueClient({account:a.p.queueAccount,requestQ:a.p.requestQ,receiptQ:a.p.receiptQ,expectedAccountSha256:AUTHORITY_ACCOUNT_PIN,expectedRequestQ:material.routingPins.requestQ,expectedReceiptQ:material.routingPins.receiptQ,token:queueToken,scopeReviewed:true,fetcher:(url,init)=>{const remaining=a.until-Date.now();must(remaining>=10000+MARGIN_MS);return fetch(url,{...init,signal:AbortSignal.any([init.signal,AbortSignal.timeout(remaining)])})}});
  const consume=createConsumeTransport({requestKey:material.pins.request.spki,receiptKey:material.pins.receipt.spki,signRequest:async m=>{const payload=JSON.stringify(m);return {payload,signature:sign(null,Buffer.from(payload),requestKey).toString('base64url')}},exchange:makeQueueExchange(client,ownerTransportJournal({custodyConfirmed:true}))});
  const provider=cloudflareProvider(a.p,publisherToken,a.until,record,'RELEASE');
  record('attempt',{artifact:a.p.artifact,policyDigest:sha256(material.policy.payload),verdictDigest:sha256(material.release.verdict.payload),trustDigest:sha256(material.release.trust.payload),ownerOkDigest:sha256(material.approval.payload),prepareReceiptDigest:a.p.prepareReceiptDigest});
  // A preparation is single-use independently of the release nonce. Do not
  // clear the marker even if a subsequent step fails; reconcile independently.
  writePrivate(dir,prefix+'-release-attempt.json',JSON.stringify({releaseNonce:a.v.nonce,prepareReceiptDigest:a.p.prepareReceiptDigest,time:Date.now()}));
  await provider.requireBaseline();await provider.requireLatest(a.p.baselineVersion);await provider.requireSettings();check();
  validateWirePreflight(a.frozen,a.p,a.until,Date.now(),"prepared-release");
  record('consume-intent',{artifact:a.p.artifact});
  must(await consume(a.input)===true);record('consume-confirmed',{artifact:a.p.artifact});
  check();const id=await provider.stageVersion(a.frozen,a.completionJwt);check();return {ok:true,receipt:await provider.activate(id,a.p.artifact)};
 }catch{return {ok:false,reason:'ARGOS HOLD or ambiguous state: reconcile independently; never retry'};}
}
