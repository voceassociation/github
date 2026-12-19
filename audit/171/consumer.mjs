// Reference adapter for one protected runner with a single durable database.
// Trust state must be provisioned independently. Never provision it from the PR.
// No production credentials or release rights. Do not use independent runner copies.
import {DatabaseSync} from 'node:sqlite';
import {statSync} from 'node:fs';
import assert from 'node:assert/strict';

export function protectedConsumer(path) {
  return request => {
    assert(statSync(path).isFile(), 'Missing trust database');
    const db = new DatabaseSync(path);
    try {
      db.exec('PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL; BEGIN IMMEDIATE');
      const now = Date.now();
      const issued = Date.parse(request.issuedAt), expires = Date.parse(request.expiresAt);
      assert(issued<=now && now<expires && expires-issued<=86400000, 'Invalid verdict time');
      assert.match(request.nonce,/^[a-f0-9]{32,64}$/);
      const trust = db.prepare('SELECT * FROM authority WHERE id=1').get();
      assert(trust && trust.active===1 && trust.fingerprint===request.keyFingerprint &&
        trust.ledger===request.ledgerCommit && trust.checked<=now && now<trust.validUntil,
        'Trust unavailable, changed, stale or revoked');
      assert(!db.prepare('SELECT 1 FROM revoked WHERE nonce=?').get(request.nonce),'Revoked verdict');
      db.prepare('INSERT INTO consumed(nonce,head,used) VALUES(?,?,?)')
        .run(request.nonce,request.headSha,now);
      db.exec('COMMIT');
      return true;
    } finally { db.close(); } // uncommitted transactions roll back
  };
}
