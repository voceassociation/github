// Owner-only v2 signature + execution. Run only from the independently reviewed
// publisher revision on the Mac that already holds the enrolled owner key.
// This helper cannot sign an attestor/custodian verdict or substitute for consume.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createPrivateKey,createPublicKey,sign,verify} from 'node:crypto';
import {sha256,hex,exact,uuid,canonical,releaseFields,parseFrozenPayload} from './argos-release-payload-v2.mjs';
import {FROZEN_RELEASE,assertProductionCommissioningBinding} from './argos-production-binding.mjs';
import {authenticateAssetPrepare,authenticatePreparedProduction,authenticatePrepareReceipt,validateWirePreflight,executeOwnerAssetPrepare,executeOwnerProduction} from './argos-owner-production.mjs';

class OwnerHold extends Error {}
const must=(x,m='Document non conforme')=>{if(!x)throw new OwnerHold(m)};
const roles=['request','receipt','verdict','attestor','owner'];
const rootSha='fead7d385f0827ff56bba4ed14104816bd4b84d1dc8350440f0e400c1b2da033';
const routingSha='729757d4487963ea69c9d8284b51250f88c1cc511d713666924291b4f0cd5724';
const credentialFields=['publisherTokenSha256','queueTokenSha256','permissionsEvidenceSha256','exclusivePublisherEvidenceSha256'];
const prepareFields=['prepareReceiptDigest','prepareNonce','completionJwtSha256'];
const baseFields=[...releaseFields,'artifact','metadataSha256','schema','publisherAccount','queueAccount','requestQ','receiptQ','baselineDeployment','baselineVersion','auditSha256','auditUntil','pinsSha256','budgetAdditionalEUR','ledgerSha','expires','preflight'];
const same=(a,b,fields)=>fields.every(f=>Object.hasOwn(a,f)&&Object.hasOwn(b,f)&&a[f]===b[f]);
const nonce=n=>hex(n,32)||hex(n,64);

function ownedDir(dir){
 const s=fs.lstatSync(dir);must(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o777)===0o700,'Dossier propriétaire non conforme');return dir;
}
function readPrivate(dir,name,max=100000){
 const fd=fs.openSync(path.join(dir,name),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
 try{const a=fs.fstatSync(fd);must(a.isFile()&&a.uid===process.getuid()&&(a.mode&0o777)===0o600&&a.nlink===1&&a.size>0&&a.size<=max,'Fichier local non conforme : '+name);
  const b=fs.readFileSync(fd),z=fs.fstatSync(fd);must(b.length===a.size&&z.size===a.size&&z.mtimeMs===a.mtimeMs&&z.ctimeMs===a.ctimeMs,'Fichier modifié pendant lecture');return b;
 }finally{fs.closeSync(fd)}
}
function createPrivateFile(dir,name,bytes){
 const fd=fs.openSync(path.join(dir,name),'wx',0o600);
 try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 const d=fs.openSync(dir,'r');try{fs.fsyncSync(d)}finally{fs.closeSync(d)}
}
function absent(dir,name){
 try{fs.lstatSync(path.join(dir,name));throw new OwnerHold('Autorisation ou tentative déjà présente : '+name)}
 catch(e){if(e?.code!=='ENOENT')throw e}
}
function key(p){
 must(exact(p,'spki,sha256')&&typeof p.spki==='string'&&hex(p.sha256,64),'Pin absent');
 const b=Buffer.from(p.spki,'base64');must(b.toString('base64')===p.spki&&sha256(b)===p.sha256,'Pin non conforme');
 const k=createPublicKey({key:b,format:'der',type:'spki'});must(k.asymmetricKeyType==='ed25519','Identité non Ed25519');return k;
}
function open(e,k){
 must(exact(e,'payload,signature')&&typeof e.payload==='string'&&Buffer.byteLength(e.payload)<=65536&&typeof e.signature==='string'&&/^[A-Za-z0-9_-]{86}$/.test(e.signature),'Enveloppe indépendante non conforme');
 const b=Buffer.from(e.signature,'base64url');must(b.length===64&&b.toString('base64url')===e.signature&&verify(null,Buffer.from(e.payload),k,b),'Signature indépendante invalide');
 return canonical(Buffer.from(e.payload));
}
function tokenHash(dir,name){
 const b=readPrivate(dir,name);try{const s=b.toString('utf8').trim();must(/^[A-Za-z0-9_-]{20,512}$/.test(s),'Jeton local non conforme : '+name);return sha256(s)}finally{b.fill(0)}
}
function password(phase){
 const fd=fs.openSync('/dev/tty','r+');let saved,restored=false;
 const restore=()=>{if(!restored&&saved){spawnSync('/bin/stty',[saved],{stdio:[fd,fd,fd]});restored=true}};
 const interrupt=()=>{restore();process.exit(130)};
 try{
  const s=spawnSync('/bin/stty',['-g'],{stdio:[fd,'pipe',fd],encoding:'utf8'});must(s.status===0&&s.stdout.trim(),'Terminal sécurisé indisponible');saved=s.stdout.trim();
  process.once('SIGINT',interrupt);process.once('SIGTERM',interrupt);process.once('SIGHUP',interrupt);
  must(spawnSync('/bin/stty',['-echo'],{stdio:[fd,fd,fd]}).status===0,'Impossible de masquer la phrase secrète');
  fs.writeSync(fd,'Phrase secrète propriétaire ('+(phase==='prepare'?'APPROUVER UNIQUEMENT LES ASSETS ; aucune publication':'APPROUVER RELEASE après consommation ARGOS')+') : ');
  const b=Buffer.alloc(4096);let i=0;
  try{while(i<b.length){const n=fs.readSync(fd,b,i,1,null);must(n!==0,'Saisie interrompue');if(b[i]===10||b[i]===13){must(i>0,'Phrase secrète vide');return Buffer.from(b.subarray(0,i))}i++}throw new OwnerHold('Phrase secrète trop longue')}finally{b.fill(0)}
 }finally{restore();fs.writeSync(fd,'\n');for(const s of ['SIGINT','SIGTERM','SIGHUP'])process.removeListener(s,interrupt);fs.closeSync(fd)}
}
function ownerSign(home,pins,k,phase,descriptor,checkTime){
 const keyDir=ownedDir(path.join(home,'.argos-owner-approval-v1'));
 const raw=readPrivate(keyDir,'owner-private.pem',10000);let pw,privateKey;
 try{
  const header=Buffer.from('-----BEGIN ENCRYPTED PRIVATE KEY-----');
  must(raw.subarray(0,header.length).equals(header),'Clé propriétaire non chiffrée ou format non approuvé');
  pw=password(phase);privateKey=createPrivateKey({key:raw,passphrase:pw});
 }finally{if(pw)pw.fill(0);raw.fill(0)}
 must(privateKey.asymmetricKeyType==='ed25519'&&createPublicKey(privateKey).export({format:'der',type:'spki'}).toString('base64')===pins.owner.spki,'Clé propriétaire non conforme');
 // No signature is made if the independent material is already too old.
 const approvedAt=Date.now(),until=checkTime(approvedAt);
 const payload=JSON.stringify({...descriptor,approvedAt,until}),signature=sign(null,Buffer.from(payload),privateKey).toString('base64url');
 must(verify(null,Buffer.from(payload),k.owner,Buffer.from(signature,'base64url')),'Signature propriétaire non conforme');
 return {payload,signature};
}

// This prevalidation is a no-write, no-network convenience to avoid asking for
// a passphrase if independent material is missing or plainly unacceptable. It
// never invents a provisional owner approval; the production authenticator
// remains authoritative and is invoked with the actual owner envelope.
function prevalidate({dir,home,phase}){
 const doc=n=>canonical(readPrivate(dir,n)),pins=doc('trust-pins.json'),routingPins=doc('routing-pins.json');
 must(sha256(JSON.stringify(pins))===rootSha&&sha256(JSON.stringify(routingPins))===routingSha,'Pins historiques non conformes');
 must(exact(pins,roles.join(','))&&new Set(roles.map(n=>pins[n]?.sha256)).size===5,'Cinq identités distinctes indispensables');
 const k=Object.fromEntries(roles.map(n=>[n,key(pins[n])]));
 const policy=doc(phase==='prepare'?'prepare-policy.json':'publisher-policy.json'),p=open(policy,k.attestor);
 const fields=phase==='prepare'?[...baseFields.filter(f=>f!=='ledgerSha'),'prepareNonce','scope',...credentialFields]:[...baseFields,...prepareFields,...credentialFields];
 must(exact(p,fields.join(','))&&p.schema===(phase==='prepare'?'argos-asset-prepare-policy-v1':'argos-publisher-policy-v2')&&p.budgetAdditionalEUR===0&&p.pinsSha256===rootSha&&hex(p.auditSha256,64)&&credentialFields.every(f=>hex(p[f],64))&&p.publisherTokenSha256!==p.queueTokenSha256&&nonce(p.prepareNonce),'Politique attestor incorrecte');
 must(Object.entries(FROZEN_RELEASE).every(([f,v])=>Object.is(p[f],v)),'Candidat #171 différent');
 assertProductionCommissioningBinding(p,pins,routingPins);
 must(uuid(p.baselineDeployment)&&uuid(p.baselineVersion)&&Number.isSafeInteger(p.auditUntil)&&Number.isSafeInteger(p.expires)&&Date.now()<p.expires&&p.expires<=p.auditUntil,'Baseline ou échéance non conforme');
 must(tokenHash(dir,'queue-token')===p.queueTokenSha256&&tokenHash(dir,'publisher-token')===p.publisherTokenSha256,'Jetons locaux non liés à la certification indépendante');
 const raw=readPrivate(ownedDir(path.join(home,'.argos-publisher-request-v1')),'request-private.pem',10000);
 try{const q=createPrivateKey(raw);must(q.asymmetricKeyType==='ed25519'&&createPublicKey(q).export({format:'der',type:'spki'}).toString('base64')===pins.request.spki,'Clé transport non conforme')}finally{raw.fill(0)}
 const artifact=readPrivate(dir,'frozen-payload.json',256*1024*1024);
 must(artifact.length===149100811,'Taille de l’artefact gelé incorrecte');
 const frozen=parseFrozenPayload(artifact,p);
 const material={pins,routingPins,policy,artifact};
 let deadline=Math.min(p.auditUntil,p.expires),descriptor,approvalName;
 const prefix='prepare-'+p.prepareNonce;
 if(phase==='prepare'){
  must(p.scope==='assets-only-no-publication','Scope PREPARE incorrect');
  approvalName='prepare-owner-ok.json';absent(dir,approvalName);absent(dir,prefix+'-attempt.json');
  descriptor={schema:'argos-owner-prepare-ok-v1',decision:'OK_ASSETS_ONLY',policyDigest:sha256(policy.payload),prepareNonce:p.prepareNonce};
 }else{
  must(hex(p.ledgerSha,40)&&hex(p.prepareReceiptDigest,64)&&hex(p.completionJwtSha256,64),'Policy RELEASE incomplète');
  const release=doc('release-envelopes.json');must(exact(release,'verdict,trust'),'Enveloppes manquantes');
  const v=open(release.verdict,k.verdict),t=open(release.trust,k.attestor);
  must(v.schema==='voce-argos-release-v1'&&v.verdict==='PASS'&&v.repository==='voceassociation/github'&&v.scope==='mcp-excellence-predictive-intelligence'&&Array.isArray(v.anomalies)&&v.anomalies.length===0,'Verdict indépendant non autorisant');
  must(t.schema==='argos-trust-v1'&&t.enabled===true&&t.scope===v.scope&&t.fingerprint===pins.verdict.sha256&&t.releaseDigest===sha256(release.verdict.payload)&&t.ledger===p.ledgerSha,'Trust indépendant non lié au verdict');
  must(same(p,v,[...releaseFields,'artifact',...prepareFields])&&same(p,t,[...releaseFields,'artifact',...prepareFields]),'Enveloppes liées à une autre préparation');
  must(nonce(v.nonce)&&v.nonce!==p.prepareNonce&&Array.isArray(t.revokedNonces)&&t.revokedNonces.length<=32&&!t.revokedNonces.includes(v.nonce)&&Number.isSafeInteger(t.epoch)&&t.epoch>0,'Nonce ou révocation incorrects');
  const now=Date.now(),issued=Date.parse(v.issuedAt),expires=Date.parse(v.expiresAt);
  must(typeof v.issuedAt==='string'&&v.issuedAt.endsWith('Z')&&typeof v.expiresAt==='string'&&v.expiresAt.endsWith('Z')&&Number.isFinite(issued)&&issued<=now&&now<expires&&expires-issued<=86400000&&Number.isSafeInteger(t.checked)&&Number.isSafeInteger(t.until)&&t.checked<=now&&now<t.until&&t.until-t.checked<=300000,'Trust expiré ou non conforme');
  must(Array.isArray(v.evidence)&&v.evidence.length>0&&v.evidence.every(u=>typeof u==='string'&&u.startsWith('https://github.com/voceassociation/github/'))&&Array.isArray(v.ci)&&v.ci.length>=2&&JSON.stringify(v.ci)===JSON.stringify(t.ci)&&new Set(v.ci.map(c=>String(c.runId))).size===v.ci.length&&v.ci.every(c=>/^[1-9][0-9]*$/.test(String(c.runId))&&c.conclusion==='success'&&hex(c.artifactSha256,64))&&v.ci.some(c=>c.artifactSha256===p.artifact),'Preuves CI non conformes');
  material.release=release;
  material.preparation={policy:doc(prefix+'-policy.json'),approval:doc(prefix+'-owner-ok.json'),observation:doc(prefix+'-observation.json'),receipt:doc(prefix+'-receipt.json'),jwt:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readPrivate(dir,prefix+'-completion.jwt',16384))};
  const r=authenticatePrepareReceipt({pins,routingPins,preparation:material.preparation,p,frozen},now);
  deadline=Math.min(deadline,t.until,expires,r.expiresAt);
  approvalName='owner-final-ok.json';absent(dir,approvalName);absent(dir,'release-'+v.nonce+'-attempt.json');absent(dir,prefix+'-release-attempt.json');
  descriptor={schema:'argos-owner-final-ok-v1',decision:'OK',policyDigest:sha256(policy.payload),verdictDigest:sha256(release.verdict.payload),trustDigest:sha256(release.trust.payload),nonce:v.nonce};
 }
 const checkTime=now=>{
  const until=phase==='prepare'?Math.min(deadline,now+3600000):deadline;
  // Reserve the additional five RELEASE preflight GETs at helper boundary.
  must(until-now>=p.preflight.worstCaseMs+(phase==='release'?25000:0),'Temps restant insuffisant avant signature ; HOLD sans relance');
  return until;
 };
 validateWirePreflight(frozen,p,checkTime(Date.now()),Date.now(),phase==='prepare'?'assets-only':'prepared-release');
 return {material,k,p,descriptor,approvalName,checkTime,deadline};
}
async function main(){
 const phase=process.argv[2];must(process.argv.length===3&&['--prepare','--release'].includes(phase),'Utiliser explicitement --prepare ou --release');
 const mode=phase.slice(2);
 must(process.platform==='darwin'&&typeof process.getuid==='function'&&!process.env.CI&&!process.env.GITHUB_ACTIONS,'Exécution réservée au Mac propriétaire');
 const home=fs.realpathSync(os.homedir());must(home.startsWith('/Users/')&&!home.includes('/shared/'),'Dossier propriétaire incorrect');
 const dir=ownedDir(path.join(home,'.argos-publisher-release-v1'));
 const x=prevalidate({dir,home,phase:mode});
 console.log(mode==='prepare'?'VOCE #171 : PREPARE assets uniquement ; aucune version, aucune activation.':'VOCE #171 : verdict PASS signé vérifié localement ; la publication exige encore la consommation ARGOS authentique.');
 console.log('SHA artefact : '+FROZEN_RELEASE.artifact+' | budget supplémentaire : 0 EUR | baseline : '+x.p.baselineVersion);
 console.log('Échéance UTC : '+new Date(x.checkTime(Date.now())).toISOString());
 const approval=ownerSign(home,x.material.pins,x.k,mode,x.descriptor,x.checkTime);
 const material={...x.material,approval};
 // Final authoritative validator: real owner signature, no simulated approval.
 const authenticatedUntil=mode==='prepare'?authenticateAssetPrepare(material).until:authenticatePreparedProduction(material).until;
 must(authenticatedUntil-Date.now()>=x.p.preflight.worstCaseMs+(mode==='release'?25000:0),'Temps restant insuffisant après signature ; aucun fichier écrit');
 // Permit reclamation of the large frozen payload before the executor re-reads it.
 delete material.artifact;delete x.material.artifact;
 createPrivateFile(dir,x.approvalName,JSON.stringify(approval));
 console.log(mode==='prepare'?'Autorisation PREPARE enregistrée ; aucune autorisation RELEASE.':'Autorisation RELEASE enregistrée ; consommation ARGOS obligatoire avant création de version.');
 // Only production executors can produce external effects; same code path as
 // their separate, explicit CLIs. They re-read and validate all local inputs.
 const r=await (mode==='prepare'?executeOwnerAssetPrepare():executeOwnerProduction());
 console.log(JSON.stringify(r));
 if(!r.ok){console.error('ARGOS HOLD ou état ambigu : ne pas relancer.');process.exitCode=1}
}
main().catch(e=>{console.error('ARGOS HOLD : '+(e instanceof OwnerHold?e.message:'document, signature ou état local non conforme').replace(/[\r\n]/g,' ').slice(0,250));process.exitCode=1});
