import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mediaMissions} from './runtime-bridge.mjs';
test('bounded editorial envelopes',()=>{
 const {posts}=JSON.parse(readFileSync(new URL('../../data/syndication/linkedin-verified-queue.json',import.meta.url)));
 const slots=['china--evidence-collector','china--documentation-engineer','china--content-quality-editor'];
 const registry=JSON.parse(readFileSync(new URL('../../data/voce-global-agent-network.json',import.meta.url)));
 assert.ok(slots.every(s=>registry.cohorts.some(c=>c.id===s.split('--')[0])&&registry.profileIds.includes(s.split('--')[1])));
 const a=mediaMissions(posts,[],slots);
 assert.equal(a.length,3);
 assert.equal(new Set(a.map(x=>x.missionId)).size,3);
 assert.deepEqual(a,mediaMissions(posts,[],slots));
 assert.ok(a.every(x=>!x.publicationVerified&&!x.remoteSubmission));
 assert.throws(()=>mediaMissions(posts,[],[slots[0],slots[0],slots[2]]));
});
