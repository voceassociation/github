import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {generateKeyPairSync,createHash,sign} from 'node:crypto';
import {protectedConsumer} from './consumer.mjs';

test('isolated signed fixture: pin, current key and nonce revocation, expiry, durable consumption',async t=>{
  const root=mkdtempSync(join(tmpdir(),'argos-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const path=join(root,'state.db');
  const {privateKey,publicKey}=generateKeyPairSync('ed25519');
  const fp=createHash('sha256').update(publicKey.export({format:'der',type:'spki'})).digest('hex');
  // Substitute only in an isolated fixture copy. Original pin tested independently.
  for(const f of ['argos-release-gate','argos-verdict','argos-ledger-reader']){
    const code=readFileSync('integrations/federation/'+f+'.mjs','utf8');
    writeFileSync(join(root,f+'.mjs'),code.replace('819deea2db70ddf58efa9e15b07b746299f2b1916c7c906dd4be6583800b783c',fp));
  }
  const {releaseGate}=await import(pathToFileURL(join(root,'argos-release-gate.mjs')));
  const now=Date.now(), ledgerCommit='f'.repeat(40),nonce='a'.repeat(32);
  const expected={repository:'voceassociation/github',pr:152,headSha:'1'.repeat(40),baseSha:'2'.repeat(40),
    ci:[1,2].map(runId=>({runId,conclusion:'success',artifactSha256:'3'.repeat(64)})),
    revocationChecked:true,revokedNonces:[],ledgerCommit};
  const env={ARGOS_LEDGER_BASE:'https://raw.githubusercontent.com/Romaineuillet/voce-argos-ledger/'+ledgerCommit,
    ARGOS_PUBLIC_KEY:publicKey.export({type:'spki',format:'pem'}),ARGOS_EXPECTED_CONTEXT:JSON.stringify(expected)};
  const {revocationChecked,revokedNonces,ledgerCommit:ignored,...scope}=expected;
  const payload=JSON.stringify({...scope,schema:'voce-argos-release-v1',verdict:'PASS',scope:'durable-rotation-release',
    anomalies:[],evidence:['https://github.com/voceassociation/github/pull/152'],nonce,
    issuedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+60000).toISOString()});
  const signature=sign(null,Buffer.from(payload),privateKey).toString('base64url');
  const fetcher=async()=>Response.json({payload,signature});
  const attempt=()=>releaseGate(env,fetcher,now,protectedConsumer(path));
  await assert.rejects(attempt(),/ENOENT/);
  const db=new DatabaseSync(path);
  t.after(()=>db.close());
  db.exec('CREATE TABLE authority(id INTEGER PRIMARY KEY,active INTEGER,fingerprint TEXT,ledger TEXT,checked INTEGER,validUntil INTEGER); CREATE TABLE revoked(nonce TEXT PRIMARY KEY); CREATE TABLE consumed(nonce TEXT PRIMARY KEY,head TEXT,used INTEGER)');
  await assert.rejects(attempt(),/Trust unavailable/);
  db.prepare('INSERT INTO authority VALUES(1,0,?,?,?,?)').run(fp,ledgerCommit,now,now+60000);
  await assert.rejects(attempt(),/Trust unavailable/);
  db.exec('UPDATE authority SET active=1,validUntil=0');
  await assert.rejects(attempt(),/Trust unavailable/);
  db.prepare('UPDATE authority SET validUntil=?').run(now+60000);
  db.prepare('INSERT INTO revoked VALUES(?)').run(nonce);
  await assert.rejects(attempt(),/Revoked verdict/);
  db.exec('DELETE FROM revoked');
  const results=await Promise.allSettled(Array.from({length:16},attempt));
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  await assert.rejects(attempt(),/UNIQUE/);
  assert.equal(db.prepare('SELECT count(*) n FROM consumed').get().n,1);
});
